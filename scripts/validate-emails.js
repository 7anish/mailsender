/**
 * Backfills the deliverability verdict across HR records already in MongoDB, so the
 * first round after this ships is not spending send slots on dead addresses.
 *
 *   npm run validate                       # check every pending, unchecked record
 *   node scripts/validate-emails.js --dry   # report only, write nothing
 *   node scripts/validate-emails.js --limit 50
 *   node scripts/validate-emails.js --recheck             # redo already-checked records
 *   node scripts/validate-emails.js --all                 # include already-sent records
 *   node scripts/validate-emails.js --concurrency 20
 *   node scripts/validate-emails.js --out invalid.csv     # dump rejects for review
 *
 * Only definitive verdicts are written. Records the resolver could not answer for are
 * left untouched and get picked up on the next run.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const config = require('../src/config');
const HrRecord = require('../src/models/HrRecord');
const { validateMany } = require('../src/validator');

const argv = process.argv.slice(2);

function flag(name) {
  return argv.includes(`--${name}`);
}

function option(name, fallback) {
  const i = argv.indexOf(`--${name}`);
  return i > -1 && argv[i + 1] ? argv[i + 1] : fallback;
}

const dry = flag('dry');
const recheck = flag('recheck');
const includeSent = flag('all');
const limit = parseInt(option('limit', '0'), 10);
const concurrency = parseInt(option('concurrency', '10'), 10);
const outFile = option('out', null);

const BATCH_SIZE = 500;

function buildFilter() {
  const filter = { type: 'HR', Email: { $exists: true, $nin: ['', null] } };
  if (!includeSent) filter.isMailSent = { $ne: true };
  // Without --recheck, skip records that already carry a verdict.
  if (!recheck) filter.emailValid = { $exists: false };
  return filter;
}

function csvCell(value) {
  const s = String(value == null ? '' : value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function main() {
  await mongoose.connect(config.mongoUri, { dbName: config.dbName });

  const filter = buildFilter();
  const total = await HrRecord.countDocuments(filter);
  const target = limit > 0 ? Math.min(limit, total) : total;

  console.log(`Checking ${target} of ${total} matching record(s)${dry ? ' (dry run — nothing will be written)' : ''}`);
  if (!target) {
    await mongoose.disconnect();
    return;
  }

  const stats = { checked: 0, valid: 0, invalid: 0, unknown: 0 };
  const byCode = new Map();
  const byDomain = new Map();
  const rejects = [];

  const query = HrRecord.find(filter).select('_id Email Name Company').sort({ _id: 1 }).lean();
  if (limit > 0) query.limit(limit);

  const cursor = query.cursor();
  let batch = [];

  async function flush() {
    if (!batch.length) return;

    const results = await validateMany(batch.map((r) => r.Email), { concurrency });
    const writes = [];

    results.forEach((result, i) => {
      const record = batch[i];
      stats.checked += 1;
      byCode.set(result.code, (byCode.get(result.code) || 0) + 1);

      if (result.valid === null) {
        stats.unknown += 1;
        return; // Leave unstamped; a resolver failure is not evidence of a bad address.
      }

      const set = {
        emailValid: result.valid,
        emailCheckedAt: new Date(),
        emailCheckCode: result.code,
        emailCheckReason: result.reason,
      };

      if (result.valid) {
        stats.valid += 1;
      } else {
        stats.invalid += 1;
        set.permanentlyFailed = true;
        set.lastError = `invalid address: ${result.reason}`;

        const domain = String(record.Email).split('@').pop().toLowerCase();
        byDomain.set(domain, (byDomain.get(domain) || 0) + 1);
        rejects.push({ ...record, code: result.code, reason: result.reason });
      }

      writes.push({ updateOne: { filter: { _id: record._id }, update: { $set: set } } });
    });

    if (writes.length && !dry) await HrRecord.bulkWrite(writes, { ordered: false });

    process.stdout.write(`\r  checked ${stats.checked}/${target}…`);
    batch = [];
  }

  for await (const record of cursor) {
    batch.push(record);
    if (batch.length >= BATCH_SIZE) await flush();
  }
  await flush();

  process.stdout.write('\r');
  console.log('\nValidation complete:');
  console.table(stats);

  console.log('\nBy verdict:');
  console.table(
    [...byCode.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([code, count]) => ({ code, count }))
  );

  if (byDomain.size) {
    console.log('\nWorst domains:');
    console.table(
      [...byDomain.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([domain, count]) => ({ domain, rejected: count }))
    );
  }

  if (outFile && rejects.length) {
    const lines = ['Email,Name,Company,Code,Reason'];
    for (const r of rejects) {
      lines.push([r.Email, r.Name, r.Company, r.code, r.reason].map(csvCell).join(','));
    }
    const outPath = path.resolve(outFile);
    fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
    console.log(`\nWrote ${rejects.length} rejected address(es) to ${outPath}`);
  }

  if (stats.unknown) {
    console.log(
      `\n${stats.unknown} record(s) could not be resolved and were left unchecked — re-run to retry them.`
    );
  }

  const pending = await HrRecord.countDocuments({
    type: 'HR',
    isMailSent: { $ne: true },
    permanentlyFailed: { $ne: true },
    emailValid: { $ne: false },
  });
  const capacity = config.accounts.length * config.dailyLimitPerAccount;

  console.log(`\nSendable pending in DB: ${pending}`);
  if (capacity > 0) {
    console.log(`At ${capacity} mails/day that is ~${Math.ceil(pending / capacity)} days of sending.`);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('\nValidation failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
