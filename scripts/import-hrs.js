/**
 * Bulk-loads the HR list into MongoDB from CSV or JSON, de-duplicating by email.
 *
 *   node scripts/import-hrs.js data/hrs.csv
 *   node scripts/import-hrs.js data/hrs.json
 *
 * CSV headers are matched case-insensitively against: Name, Email, Title, Company.
 */
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const config = require('../src/config');
const HrRecord = require('../src/models/HrRecord');
const { validateEmail } = require('../src/validator');

const file = process.argv[2];

if (!file) {
  console.error('Usage: node scripts/import-hrs.js <path-to-csv-or-json>');
  process.exit(1);
}

/** Minimal RFC-4180 CSV parser — handles quoted fields containing commas and newlines. */
function parseCsv(raw) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i += 1) {
    const char = raw[i];

    if (inQuotes) {
      if (char === '"') {
        if (raw[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') inQuotes = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function csvToRecords(raw) {
  const rows = parseCsv(raw);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const indexOf = (name) => headers.indexOf(name);

  const idx = {
    name: indexOf('name'),
    email: indexOf('email'),
    title: indexOf('title'),
    company: indexOf('company'),
  };

  if (idx.email === -1) {
    throw new Error(`CSV must have an "Email" column. Found: ${headers.join(', ')}`);
  }

  return rows.slice(1).map((cells) => ({
    Name: idx.name > -1 ? (cells[idx.name] || '').trim() : '',
    Email: (cells[idx.email] || '').trim(),
    Title: idx.title > -1 ? (cells[idx.title] || '').trim() : '',
    Company: idx.company > -1 ? (cells[idx.company] || '').trim() : '',
  }));
}

async function main() {
  const filePath = path.resolve(file);
  const raw = fs.readFileSync(filePath, 'utf8');

  const parsed = path.extname(filePath).toLowerCase() === '.json' ? JSON.parse(raw) : csvToRecords(raw);
  const rows = Array.isArray(parsed) ? parsed : [parsed];

  console.log(`Parsed ${rows.length} row(s) from ${path.basename(filePath)}`);

  await mongoose.connect(config.mongoUri, { dbName: config.dbName });

  const seen = new Set();
  const stats = { inserted: 0, duplicateInFile: 0, alreadyInDb: 0, invalid: 0, badDomain: 0 };

  for (const row of rows) {
    const verdict = await validateEmail(row.Email || row.email || '');
    const email = verdict.email;

    // Malformed addresses are worthless — drop them at the door, as before.
    if (verdict.code === 'syntax' || verdict.code === 'typo-domain') {
      stats.invalid += 1;
      console.warn(`  [invalid] ${email || '(blank)'}: ${verdict.reason}`);
      continue;
    }
    if (seen.has(email)) {
      stats.duplicateInFile += 1;
      continue;
    }
    seen.add(email);

    const existing = await HrRecord.findOne({ Email: email }).select('_id').lean();
    if (existing) {
      stats.alreadyInDb += 1;
      continue;
    }

    const record = {
      Name: row.Name || row.name || '',
      Email: email,
      Title: row.Title || row.title || '',
      Company: row.Company || row.company || '',
      type: 'HR',
      isMailSent: false,
      isFollowUp: false,
      attempts: 0,
    };

    // A dead domain still gets a row — inserting it keeps the audit trail and stops the
    // same bad address sneaking back in on the next import via the de-dupe check above.
    // `valid === null` means DNS could not answer; leave it unstamped and let the
    // send-time check decide later.
    if (verdict.valid !== null) {
      record.emailValid = verdict.valid;
      record.emailCheckedAt = new Date();
      record.emailCheckCode = verdict.code;
      record.emailCheckReason = verdict.reason;
    }

    if (verdict.valid === false) {
      record.permanentlyFailed = true;
      record.lastError = `invalid address: ${verdict.reason}`;
      stats.badDomain += 1;
      console.warn(`  [bad domain] ${email}: ${verdict.reason}`);
    } else {
      stats.inserted += 1;
    }

    await HrRecord.create(record);
  }

  // Mirrors claimNextHr(): flagged rows exist in the DB but will never be mailed, so
  // counting them would inflate the projection.
  const pending = await HrRecord.countDocuments({
    type: 'HR',
    isMailSent: { $ne: true },
    permanentlyFailed: { $ne: true },
    emailValid: { $ne: false },
  });
  const capacity = config.accounts.length * config.dailyLimitPerAccount;

  console.log('\nImport complete:');
  console.table(stats);
  console.log(`Sendable pending in DB: ${pending}`);
  console.log(`At ${capacity} mails/day that is ~${Math.ceil(pending / capacity)} days to work through.`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error('Import failed:', err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
