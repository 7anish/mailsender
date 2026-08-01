const templates = require('./index');
const SendLog = require('../models/SendLog');
const { randomBetween } = require('../utils/time');

/**
 * Picks a template for the next send from `accountId`.
 *
 * Sending the same template twice in a row from one Gmail account is the fastest
 * way to look like bulk mail, so we exclude whatever that account used most
 * recently and pick at random from the rest.
 */
const RECENT_WINDOW = 12;

async function pickTemplate(accountId) {
  let recentIds = [];

  try {
    const recent = await SendLog.find({ accountId, status: 'sent' })
      .sort({ createdAt: -1 })
      .limit(RECENT_WINDOW)
      .select('templateId')
      .lean();
    recentIds = recent.map((r) => r.templateId);
  } catch (err) {
    // A history lookup failure must never block a send — fall back to pure random.
    console.warn(`[picker] could not read recent history: ${err.message}`);
  }

  const recentSet = new Set(recentIds);
  const fresh = templates.filter((t) => !recentSet.has(t.id));
  const pool = fresh.length > 0 ? fresh : templates;

  return pool[randomBetween(0, pool.length - 1)];
}

module.exports = { pickTemplate, templateCount: templates.length };
