const fs = require('fs');
const nodemailer = require('nodemailer');

const config = require('./config');
const HrRecord = require('./models/HrRecord');
const SendLog = require('./models/SendLog');
const { pickTemplate } = require('./templates/picker');
const { render } = require('./templates/render');
const { dayKey, clock, sleep, randomBetween } = require('./utils/time');

const MAX_ATTEMPTS = 3;

const transports = new Map();

function getTransport(account) {
  if (!transports.has(account.id)) {
    transports.set(
      account.id,
      nodemailer.createTransport({
        service: 'gmail',
        // Gmail throttles hard on burst connections; one at a time is plenty for 10/day.
        pool: true,
        maxConnections: 1,
        maxMessages: 20,
        auth: { user: account.user, pass: account.pass },
      })
    );
  }
  return transports.get(account.id);
}

/** Confirms each app password actually works, before the first cron round fires. */
async function verifyAccounts() {
  const results = [];
  for (const account of config.accounts) {
    try {
      await getTransport(account).verify();
      results.push({ account: account.user, ok: true });
      console.log(`[mailer] ${account.id} (${account.user}) authenticated`);
    } catch (err) {
      results.push({ account: account.user, ok: false, error: err.message });
      console.error(`[mailer] ${account.id} (${account.user}) FAILED auth: ${err.message}`);
    }
  }
  return results;
}

/** How many mails this account has already sent today, read from the durable log. */
async function sentTodayCount(accountId, day = dayKey()) {
  return SendLog.countDocuments({ day, accountId, status: 'sent' });
}

/**
 * Atomically claims the next unsent HR record.
 *
 * The findOneAndUpdate bumps `attempts` and `lastAttemptAt` in the same operation that
 * selects the row, so two overlapping rounds can never grab the same HR.
 */
async function claimNextHr() {
  return HrRecord.findOneAndUpdate(
    {
      type: 'HR',
      isMailSent: { $ne: true },
      permanentlyFailed: { $ne: true },
      Email: { $exists: true, $nin: ['', null] },
      // `attempts: {$lt: N}` alone would exclude every pre-existing record, because a
      // missing field does not match $lt. Imported rows have no `attempts` yet.
      $or: [{ attempts: { $exists: false } }, { attempts: { $lt: MAX_ATTEMPTS } }],
    },
    { $inc: { attempts: 1 }, $set: { lastAttemptAt: new Date() } },
    { sort: { _id: 1 }, new: true }
  ).lean();
}

function resumeAttachment() {
  if (!fs.existsSync(config.resumePath)) {
    console.warn(`[mailer] resume not found at ${config.resumePath} — sending without attachment`);
    return [];
  }
  return [{ filename: config.resumeFileName, path: config.resumePath, contentType: 'application/pdf' }];
}

/** Sends one mail from one account to one HR, and records the outcome. */
async function sendOne(account, hr) {
  const template = await pickTemplate(account.id);
  const { subject, html, text } = render(template, hr);
  const day = dayKey();

  const message = {
    from: `"${account.fromName}" <${account.user}>`,
    to: hr.Email,
    replyTo: config.candidate.email,
    subject,
    html,
    text,
    attachments: resumeAttachment(),
    headers: {
      // Tells Gmail/Outlook this is a person-to-person mail, not a marketing blast.
      'X-Entity-Ref-ID': String(hr._id),
    },
  };

  if (config.dryRun) {
    console.log(`[DRY RUN] ${account.user} -> ${hr.Email} | "${subject}" | template=${template.id}`);
    return { ok: true, dryRun: true, templateId: template.id, subject };
  }

  try {
    const info = await getTransport(account).sendMail(message);

    await HrRecord.updateOne(
      { _id: hr._id },
      {
        $set: {
          isMailSent: true,
          sentAt: new Date(),
          sentFrom: account.user,
          templateId: template.id,
          lastError: null,
        },
      }
    );

    await SendLog.create({
      day,
      accountId: account.id,
      accountEmail: account.user,
      hrId: hr._id,
      toEmail: hr.Email,
      company: hr.Company,
      templateId: template.id,
      subject,
      status: 'sent',
      messageId: info.messageId,
    });

    console.log(`[sent] ${account.user} -> ${hr.Email} (${hr.Company || 'n/a'}) | template=${template.id}`);
    return { ok: true, templateId: template.id, subject, messageId: info.messageId };
  } catch (err) {
    const isFinal = (hr.attempts || 1) >= MAX_ATTEMPTS;

    await HrRecord.updateOne(
      { _id: hr._id },
      { $set: { lastError: err.message, permanentlyFailed: isFinal } }
    );

    await SendLog.create({
      day,
      accountId: account.id,
      accountEmail: account.user,
      hrId: hr._id,
      toEmail: hr.Email,
      company: hr.Company,
      templateId: template.id,
      subject,
      status: 'failed',
      error: err.message,
    });

    console.error(
      `[failed] ${account.user} -> ${hr.Email}: ${err.message}` +
        (isFinal ? ' (max attempts reached, giving up on this record)' : ' (will retry)')
    );
    return { ok: false, error: err.message, templateId: template.id };
  }
}

/**
 * One hourly round: every account under its daily quota sends `perAccountPerRound` mails.
 * With the defaults that is 3 mails per round, 10 rounds a day, 30 mails a day.
 */
async function runRound(reason = 'scheduled') {
  const day = dayKey();
  const summary = { day, at: clock(), reason, sent: 0, failed: 0, skipped: [], accounts: [] };

  console.log(`\n=== round start (${reason}) ${day} ${clock()} ${config.timezone} ===`);

  for (const account of config.accounts) {
    const used = await sentTodayCount(account.id, day);
    const remaining = config.dailyLimitPerAccount - used;

    if (remaining <= 0) {
      console.log(`[skip] ${account.user} hit its daily limit (${used}/${config.dailyLimitPerAccount})`);
      summary.skipped.push({ account: account.user, reason: 'daily-limit', used });
      continue;
    }

    const toSend = Math.min(config.perAccountPerRound, remaining);
    const accountResult = { account: account.user, sent: 0, failed: 0, usedBefore: used };

    for (let i = 0; i < toSend; i += 1) {
      const hr = await claimNextHr();

      if (!hr) {
        console.log('[done] no unsent HR records left in the database');
        accountResult.exhausted = true;
        break;
      }

      // Spread sends out inside the hour so three accounts never fire on the same second.
      const wait = randomBetween(config.jitterMinMs, config.jitterMaxMs);
      console.log(`[wait] ${Math.round(wait / 1000)}s before ${account.user} -> ${hr.Email}`);
      await sleep(wait);

      const result = await sendOne(account, hr);
      if (result.ok) {
        summary.sent += 1;
        accountResult.sent += 1;
      } else {
        summary.failed += 1;
        accountResult.failed += 1;
      }
    }

    summary.accounts.push(accountResult);
  }

  console.log(`=== round end: ${summary.sent} sent, ${summary.failed} failed ===\n`);
  return summary;
}

async function getStats() {
  const day = dayKey();

  const [total, sent, pending, failed] = await Promise.all([
    HrRecord.countDocuments({ type: 'HR' }),
    HrRecord.countDocuments({ type: 'HR', isMailSent: true }),
    HrRecord.countDocuments({
      type: 'HR',
      isMailSent: { $ne: true },
      permanentlyFailed: { $ne: true },
      Email: { $exists: true, $nin: ['', null] },
    }),
    HrRecord.countDocuments({ type: 'HR', permanentlyFailed: true }),
  ]);

  const perAccount = [];
  for (const account of config.accounts) {
    const used = await sentTodayCount(account.id, day);
    perAccount.push({
      account: account.user,
      sentToday: used,
      dailyLimit: config.dailyLimitPerAccount,
      remainingToday: Math.max(0, config.dailyLimitPerAccount - used),
    });
  }

  const dailyCapacity = config.accounts.length * config.dailyLimitPerAccount;

  return {
    day,
    timezone: config.timezone,
    time: clock(),
    hrRecords: { total, sent, pending, permanentlyFailed: failed },
    today: {
      sent: perAccount.reduce((sum, a) => sum + a.sentToday, 0),
      capacity: dailyCapacity,
      perAccount,
    },
    projection: {
      dailyCapacity,
      daysToFinish: dailyCapacity > 0 ? Math.ceil(pending / dailyCapacity) : null,
    },
    schedule: { hours: config.sendHours, timezone: config.timezone },
    dryRun: config.dryRun,
  };
}

module.exports = { runRound, getStats, verifyAccounts, sentTodayCount, sendOne, claimNextHr };
