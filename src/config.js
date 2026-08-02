require('dotenv').config();

const path = require('path');

function required(key) {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

/**
 * Google displays app passwords as "abcd efgh ijkl mnop", so that is what gets pasted
 * into .env. The spaces are presentational — SMTP wants the bare 16 characters, and
 * leaving them in produces a misleading "535 Username and Password not accepted".
 */
function cleanAppPassword(raw) {
  return String(raw).replace(/\s+/g, '');
}

/**
 * Three Gmail accounts. Each one is allowed DAILY_LIMIT_PER_ACCOUNT sends per day.
 * Configure GMAIL_USER_1..3 / GMAIL_APP_PASSWORD_1..3 in .env
 */
function loadAccounts() {
  const accounts = [];

  for (let i = 1; i <= 3; i += 1) {
    const user = process.env[`GMAIL_USER_${i}`];
    const pass = process.env[`GMAIL_APP_PASSWORD_${i}`];
    if (!user || !pass) continue;

    accounts.push({
      id: `acct${i}`,
      user: user.trim(),
      pass: cleanAppPassword(pass),
      fromName: process.env[`FROM_NAME_${i}`] || process.env.FROM_NAME || 'Anish Kumar',
    });
  }

  // Backwards compatibility with the original single-account setup.
  if (accounts.length === 0 && process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    accounts.push({
      id: 'acct1',
      user: process.env.GMAIL_USER.trim(),
      pass: cleanAppPassword(process.env.GMAIL_APP_PASSWORD),
      fromName: process.env.FROM_NAME || 'Anish Kumar',
    });
  }

  if (accounts.length === 0) {
    throw new Error('No Gmail accounts configured. Set GMAIL_USER_1 / GMAIL_APP_PASSWORD_1 at minimum.');
  }

  return accounts;
}

/** Hours (24h, in TIMEZONE) at which a sending round fires. 10 rounds x 3 accounts = 30 mails/day. */
function parseHours(raw) {
  return String(raw)
    .split(',')
    .map((h) => parseInt(h.trim(), 10))
    .filter((h) => Number.isInteger(h) && h >= 0 && h <= 23)
    .sort((a, b) => a - b);
}

const config = {
  mongoUri: required('MONGODB_URI'),
  dbName: process.env.MONGODB_DB || 'hrmailsender',
  collectionName: process.env.MONGODB_COLLECTION || 'hrs',

  accounts: loadAccounts(),

  timezone: process.env.TIMEZONE || 'Asia/Kolkata',
  sendHours: parseHours(process.env.SEND_HOURS || '8,9,10,11,12,13,14,15,16,17'),

  // Per account, per day. 3 accounts x 10 = 30 mails/day.
  dailyLimitPerAccount: parseInt(process.env.DAILY_LIMIT_PER_ACCOUNT || '10', 10),
  // How many mails each account sends in a single hourly round.
  perAccountPerRound: parseInt(process.env.PER_ACCOUNT_PER_ROUND || '1', 10),

  // Random delay (ms) applied before each individual send so the pattern is not robotic.
  jitterMinMs: parseInt(process.env.JITTER_MIN_MS || '20000', 10),
  jitterMaxMs: parseInt(process.env.JITTER_MAX_MS || '240000', 10),

  // Syntax + MX/DNS check before a record is allowed to consume a send slot.
  // Set EMAIL_VALIDATION=false to restore the old "send to whatever is in the DB" behaviour.
  emailValidation: process.env.EMAIL_VALIDATION !== 'false',
  emailRecheckDays: parseInt(process.env.EMAIL_RECHECK_DAYS || '30', 10),
  mxCacheTtlDays: parseInt(process.env.MX_CACHE_TTL_DAYS || '7', 10),
  dnsTimeoutMs: parseInt(process.env.DNS_TIMEOUT_MS || '5000', 10),
  // Explicit DNS servers for MX lookups. Leave empty to use the system resolver — but note
  // dns.resolveMx() talks DNS directly (c-ares) instead of going through the OS, so a host
  // whose resolv config points somewhere dead (a stopped local resolver, a VPN client) fails
  // every lookup. The validator auto-falls back to public resolvers in that case.
  dnsServers: String(process.env.DNS_SERVERS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  // Loop guard: how many invalid records a single round may discard while hunting for a good one.
  maxValidationSkipsPerRound: parseInt(process.env.MAX_VALIDATION_SKIPS_PER_ROUND || '50', 10),

  resumePath: path.resolve(process.env.RESUME_PATH || path.join(__dirname, '..', 'public', 'Anish_Resume.pdf')),
  resumeFileName: process.env.RESUME_FILE_NAME || 'Anish_Kumar_Resume.pdf',

  port: parseInt(process.env.PORT || '3000', 10),
  runOnStartup: process.env.RUN_ON_STARTUP === 'true',
  dryRun: process.env.DRY_RUN === 'true',

  // Everything the templates interpolate. Change here, not in 26 template files.
  candidate: {
    name: process.env.CANDIDATE_NAME || 'Anish Kumar',
    role: process.env.CANDIDATE_ROLE || 'Full Stack & DevOps Engineer',
    phone: process.env.CANDIDATE_PHONE || '+91 62038 21043',
    email: process.env.CANDIDATE_EMAIL || 'anissh946@gmail.com',
    linkedin: process.env.CANDIDATE_LINKEDIN || 'https://www.linkedin.com/in/7anish/',
    github: process.env.CANDIDATE_GITHUB || 'https://github.com/7anish',
    college: process.env.CANDIDATE_COLLEGE || 'KIET Group of Institutions (AKTU)',
    degree: process.env.CANDIDATE_DEGREE || 'B.Tech, Computer Science',
    gradYear: process.env.CANDIDATE_GRAD_YEAR || '2027',
    cgpa: process.env.CANDIDATE_CGPA || '8.59',
    currentCompany: process.env.CANDIDATE_CURRENT_COMPANY || 'Xcentic',
    location: process.env.CANDIDATE_LOCATION || 'Delhi-NCR',
    stack: process.env.CANDIDATE_STACK || 'Node.js, React.js, Next.js, TypeScript, MongoDB, PostgreSQL, Docker, AWS',
  },
};

module.exports = config;
