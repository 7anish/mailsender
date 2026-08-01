# HR Mail Sender

Automated job-application mailer. Rotates **30 formal application letters** across **3 Gmail
accounts**, attaching your resume, and sends **30 mails a day** — one round every hour from
8 AM to 5 PM IST, 1 mail per account per round.

Every template is written as formal business correspondence from a candidate to an HR
professional: it opens with the purpose, names the position sought and the position currently
held, supports it with verifiable figures, and closes with a courteous request.

At 30/day, an 1800-contact list takes **60 days** to work through.

```
08:00  acct1 → hr#1     09:00  acct1 → hr#4     …   17:00  acct1 → hr#28
       acct2 → hr#2            acct2 → hr#5              acct2 → hr#29
       acct3 → hr#3            acct3 → hr#6              acct3 → hr#30
```

Each account sends 10/day — far below Gmail's ~500/day limit, which is the point: low, steady
volume from a real account with a real signature is what keeps you out of spam folders.

## Setup

**1. Install**

```bash
npm install
cp .env.example .env
```

**2. Get an App Password for each of the 3 Gmail accounts**

Enable 2-Step Verification, then visit <https://myaccount.google.com/apppasswords>, create a
password for "Mail", and paste the 16 characters into `.env` **without spaces**. Your normal
Gmail password will not work.

**3. Fill in `.env`** — Mongo URI, the three accounts, and your candidate details. Everything
under `CANDIDATE_*` is interpolated into all 30 templates, so you change your phone number in
one place, not thirty.

**4. Load your HR list** (skip if it is already in Mongo)

```bash
npm run import data/hrs.csv     # needs an "Email" column; Name/Title/Company optional
npm run import data/hrs.json
```

De-duplicates by email against both the file and the database.

**5. Send yourself a test from all three accounts**

```bash
npm run test:send you@gmail.com
```

Check that all three arrive, the resume attaches, and none land in Spam.

**6. Do a dry run** — set `DRY_RUN=true` and `RUN_ON_STARTUP=true` in `.env`, then `npm start`.
It logs exactly what it would send without sending anything. Set both back to `false` when happy.

**7. Go live**

```bash
npm start
```

## Endpoints

| Route | What it does |
| --- | --- |
| `GET /health` | DB state + uptime. Point your host's health check here. |
| `GET /stats` | Sent/pending counts, per-account quota used today, days remaining. |
| `GET /preview` | Renders all 30 templates in the browser with sample data. |
| `GET /templates` | Lists template ids. |
| `POST /run` | Fires a round immediately. Needs `x-admin-token: $ADMIN_TOKEN`. |

## Configuration

| Variable | Default | Notes |
| --- | --- | --- |
| `SEND_HOURS` | `8,…,17` | Hours a round fires. 10 hours × 3 accounts = 30/day. |
| `DAILY_LIMIT_PER_ACCOUNT` | `10` | Hard ceiling per account per day. |
| `PER_ACCOUNT_PER_ROUND` | `1` | Mails each account sends per round. |
| `TIMEZONE` | `Asia/Kolkata` | All scheduling and daily quota resets use this. |
| `JITTER_MIN_MS` / `JITTER_MAX_MS` | `20s` / `4m` | Random pause before each send. |
| `DRY_RUN` | `false` | Log instead of send. |
| `RUN_ON_STARTUP` | `false` | Fire a round on boot rather than waiting for the hour. |

**Want 60/day?** Set `PER_ACCOUNT_PER_ROUND=2` and `DAILY_LIMIT_PER_ACCOUNT=20`. Do not do this
on brand-new accounts.

## Deployment

Any always-on Node host works — Railway, Render, Fly.io, or a VPS with PM2. Set the `.env`
values as environment variables in the host's dashboard (never commit `.env`).

```bash
# VPS with PM2
pm2 start src/app.js --name hrmailsender && pm2 save && pm2 startup
```

Two things to watch:

- **Free tiers sleep.** Render's free web service idles out and the cron stops with it. Ping
  `/health` every 10 minutes from an uptime monitor, or use a paid/background instance.
- **Set `TIMEZONE`, not the server clock.** The scheduler converts on its own; the host being
  on UTC does not matter.

## How it avoids the spam folder

- 10/day per account, hourly, with a 20s–4m random jitter — no burst pattern.
- A different template each time; the picker excludes the last 12 used by that account.
- Every mail sends `text/plain` alongside the HTML. HTML-only cold mail gets filtered hard.
- Real signature, real reply-to, and an opt-out line in every footer.
- No tracking pixels, no link shorteners, no images.

If test mails land in Spam, drop `DAILY_LIMIT_PER_ACCOUNT` to `3` for the first week to warm
the accounts up, then step it back to 10.

## Data model

The `hrs` collection is read as-is; the app writes back progress fields.

```json
{
  "Name": "Akanksha Puri",
  "Email": "akanksha.puri@sourcefuse.com",
  "Title": "Associate Director HR",
  "Company": "SourceFuse Technologies",
  "type": "HR",
  "isMailSent": false,

  "sentAt": null,
  "sentFrom": null,
  "templateId": null,
  "attempts": 0,
  "lastError": null,
  "permanentlyFailed": false
}
```

Only `type: "HR"` records with `isMailSent` unset/false and a valid `Email` are picked up.
Records are claimed atomically, so a manual `/run` overlapping a scheduled round can never
double-send. A record failing 3 times is marked `permanentlyFailed` and skipped.

A second collection, `sendlogs`, records every attempt — this is what enforces the daily quota
across restarts, and it doubles as your audit trail of who was contacted and when.

## Project layout

```
src/
  app.js                 Express server + bootstrap
  config.js              Env parsing, the 3 accounts, candidate details
  mailer.js              Quota checks, atomic claim, send, logging
  scheduler.js           node-cron hourly rounds
  models/                HrRecord, SendLog
  templates/
    index.js             The 30 templates
    render.js            Blocks → HTML + plain text
    picker.js            Rotation that avoids recent repeats
scripts/
  import-hrs.js          CSV/JSON bulk import
  test-send.js           Test mail from every account
public/
  Anish_Resume.pdf       Attached to every mail
```

## Editing templates

A template is a subject function and a list of blocks:

```js
{
  id: 'my-template',
  tone: 'formal',
  subject: (v) => `Application for Software Engineer Position at ${v.company}`,
  body: (v) => [
    ['p', v.greeting],
    ['p', `I am writing to apply for a position at <b>${v.company}</b>. I am presently
           a ${v.role} at ${v.currentCompany}.`],
    ['ul', ['point one', 'point two']],
    ['p', 'Thank you for your consideration.'],
  ],
  closing: 'Yours faithfully,',   // optional; defaults to "Sincerely,"
}
```

`v` holds every `CANDIDATE_*` value plus `hrName`, `firstName`, `company`, `title`, `greeting`
(`Dear <Full Name>,` / `Dear Sir/Madam,`) and `teamGreeting` (falls back to `Dear Hiring Team,`).
HR-supplied values are HTML-escaped by the renderer. The plain-text part is generated from the
same blocks, so you never write an email twice.

Greetings deliberately avoid *Mr./Ms.* — the HR list stores names, not titles, and an incorrect
honorific on a job application costs more than the plain form does.

Preview your change at `http://localhost:3000/preview/my-template`.
