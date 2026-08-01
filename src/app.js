const express = require('express');
const mongoose = require('mongoose');

const config = require('./config');
const scheduler = require('./scheduler');
const templates = require('./templates');
const { render } = require('./templates/render');
const { getStats, verifyAccounts } = require('./mailer');

const app = express();
app.use(express.json());

/** Simple shared-secret guard for the endpoints that can send mail. */
function requireToken(req, res, next) {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) {
    return res.status(503).json({ error: 'ADMIN_TOKEN is not set — protected routes are disabled' });
  }
  const provided = req.get('x-admin-token') || req.query.token;
  if (provided !== expected) return res.status(401).json({ error: 'unauthorized' });
  return next();
}

app.get('/', (req, res) => {
  res.json({
    service: 'hrmailsender',
    status: 'running',
    accounts: config.accounts.length,
    templates: templates.length,
    schedule: `${config.sendHours.join(', ')} (${config.timezone})`,
    dailyCapacity: config.accounts.length * config.dailyLimitPerAccount,
  });
});

// Keeps free-tier hosts (Render/Railway) from sleeping the process between rounds.
app.get('/health', (req, res) => {
  res.json({
    ok: mongoose.connection.readyState === 1,
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    roundInProgress: scheduler.isRunning(),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.get('/stats', async (req, res) => {
  try {
    res.json(await getStats());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Preview any template in the browser without sending anything.
 * Express 5 uses path-to-regexp v8, where an optional segment is `{/:param}` — a
 * trailing `:param?` throws at registration time.
 */
app.get('/preview{/:templateId}', (req, res) => {
  const template = req.params.templateId
    ? templates.find((t) => t.id === req.params.templateId)
    : templates[0];

  if (!template) {
    return res.status(404).json({ error: 'unknown template', available: templates.map((t) => t.id) });
  }

  const sample = {
    Name: req.query.name || 'Akanksha Puri',
    Company: req.query.company || 'SourceFuse Technologies',
    Title: req.query.title || 'Associate Director HR',
    Email: req.query.email || 'hr@example.com',
    _id: 'preview',
  };

  const { subject, html } = render(template, sample);
  const nav = templates
    .map((t) => `<a href="/preview/${t.id}" style="margin-right:10px">${t.id}</a>`)
    .join(' ');

  return res.send(
    `<div style="font-family:monospace;padding:12px;background:#eee;font-size:12px">` +
      `<b>${template.id}</b> (${template.tone}) &nbsp; subject: <b>${subject}</b><br/><br/>${nav}</div>${html}`
  );
});

app.get('/templates', (req, res) => {
  res.json(templates.map((t) => ({ id: t.id, tone: t.tone })));
});

/** Fire a round immediately — for testing, or to catch up after downtime. */
app.post('/run', requireToken, async (req, res) => {
  if (scheduler.isRunning()) return res.status(409).json({ error: 'a round is already in progress' });

  // Rounds take minutes (jitter delays), so answer now and let it finish in the background.
  res.json({ started: true, message: 'round started — poll /stats for the result' });
  scheduler.guardedRound('manual');
});

async function bootstrap() {
  await mongoose.connect(config.mongoUri, { dbName: config.dbName });
  console.log(`[db] connected to ${config.dbName}`);

  await verifyAccounts();
  scheduler.start();

  app.listen(config.port, () => {
    console.log(`[http] listening on :${config.port}`);
    console.log(`[http] GET /stats · GET /preview · POST /run (x-admin-token)`);
  });

  if (config.runOnStartup) {
    console.log('[boot] RUN_ON_STARTUP=true — firing an immediate round');
    scheduler.guardedRound('startup');
  }
}

async function shutdown(signal) {
  console.log(`\n[${signal}] shutting down`);
  await scheduler.stop();
  await mongoose.disconnect();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

bootstrap().catch((err) => {
  console.error('[boot] fatal:', err.message);
  process.exit(1);
});
