/**
 * Sends ONE test mail using the first template and the first Gmail account.
 * Standalone — no MongoDB, no scheduler, no quota tracking.
 *
 *   node scripts/send-one.js                  send to the default test address
 *   node scripts/send-one.js other@mail.com   send somewhere else
 *   node scripts/send-one.js --dry            render and print, send nothing
 */
const fs = require('fs');
const nodemailer = require('nodemailer');

const config = require('../src/config');
const templates = require('../src/templates');
const { render } = require('../src/templates/render');

const DEFAULT_TO = 'anish133sn@gmail.com';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry');
const to = args.find((a) => a.includes('@')) || DEFAULT_TO;

const account = config.accounts[0];
const template = templates[0];

// Sample HR record, so the template has a name and company to address.
const sampleHr = {
  _id: 'test',
  Name: 'Akanksha Puri',
  Email: to,
  Title: 'Associate Director HR',
  Company: 'SourceFuse Technologies',
};

async function main() {
  const { subject, html, text } = render(template, sampleHr);

  const hasResume = fs.existsSync(config.resumePath);
  if (!hasResume) console.warn(`WARNING: no resume at ${config.resumePath}\n`);

  console.log(`From     : ${account.fromName} <${account.user}>  (${account.id})`);
  console.log(`To       : ${to}`);
  console.log(`Template : ${template.id}`);
  console.log(`Subject  : ${subject}`);
  console.log(`Resume   : ${hasResume ? config.resumeFileName : 'NOT ATTACHED'}`);
  console.log(`\n${'-'.repeat(60)}\n${text}\n${'-'.repeat(60)}\n`);

  if (dryRun) {
    console.log('--dry given: nothing was sent.');
    return;
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: account.user, pass: account.pass },
  });

  try {
    await transporter.verify();
    console.log('SMTP authentication OK, sending...');

    const info = await transporter.sendMail({
      from: `"${account.fromName}" <${account.user}>`,
      to,
      replyTo: config.candidate.email,
      subject,
      html,
      text,
      attachments: hasResume
        ? [{ filename: config.resumeFileName, path: config.resumePath, contentType: 'application/pdf' }]
        : [],
    });

    console.log(`\nSent. messageId: ${info.messageId}`);
    console.log('Check the inbox, and check Spam too.');
  } catch (err) {
    console.error(`\nFAILED: ${err.message}`);
    if (/Username and Password not accepted|BadCredentials/i.test(err.message)) {
      console.error('\nThat is an auth error. Check that:');
      console.error('  - 2-Step Verification is ON for this account');
      console.error('  - GMAIL_APP_PASSWORD_1 is an App Password, not the login password');
      console.error('  - the App Password has not been revoked');
    }
    process.exitCode = 1;
  } finally {
    transporter.close();
  }
}

main();
