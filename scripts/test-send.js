/**
 * Sends one real test mail to yourself from EVERY configured account, so you can
 * confirm app passwords, the resume attachment, and inbox placement before the
 * scheduler ever touches the real HR list.
 *
 *   node scripts/test-send.js you@gmail.com
 *   node scripts/test-send.js you@gmail.com direct-intro
 */
const mongoose = require('mongoose');

const config = require('../src/config');
const templates = require('../src/templates');
const { render } = require('../src/templates/render');
const { sleep } = require('../src/utils/time');

const nodemailer = require('nodemailer');
const fs = require('fs');

const to = process.argv[2];
const templateId = process.argv[3];

if (!to) {
  console.error('Usage: node scripts/test-send.js <your-email> [templateId]');
  process.exit(1);
}

const sampleHr = {
  _id: new mongoose.Types.ObjectId(),
  Name: 'Akanksha Puri',
  Company: 'SourceFuse Technologies',
  Title: 'Associate Director HR',
  Email: to,
};

async function main() {
  const attachments = fs.existsSync(config.resumePath)
    ? [{ filename: config.resumeFileName, path: config.resumePath, contentType: 'application/pdf' }]
    : [];

  if (attachments.length === 0) {
    console.warn(`WARNING: no resume found at ${config.resumePath}`);
  }

  for (const [index, account] of config.accounts.entries()) {
    // A different template per account, unless one was named explicitly.
    const template = templateId
      ? templates.find((t) => t.id === templateId)
      : templates[index % templates.length];

    if (!template) {
      console.error(`Unknown template "${templateId}". Available: ${templates.map((t) => t.id).join(', ')}`);
      process.exit(1);
    }

    const { subject, html, text } = render(template, sampleHr);
    const transport = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: account.user, pass: account.pass },
    });

    try {
      await transport.verify();
      const info = await transport.sendMail({
        from: `"${account.fromName}" <${account.user}>`,
        to,
        replyTo: config.candidate.email,
        subject: `[TEST] ${subject}`,
        html,
        text,
        attachments,
      });
      console.log(`OK   ${account.user} -> ${to} | template=${template.id} | ${info.messageId}`);
    } catch (err) {
      console.error(`FAIL ${account.user}: ${err.message}`);
    } finally {
      transport.close();
    }

    await sleep(2000);
  }

  console.log('\nCheck your inbox — and check Spam. If any landed in Spam, warm the accounts up');
  console.log('by lowering DAILY_LIMIT_PER_ACCOUNT to 3-5 for the first week.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
