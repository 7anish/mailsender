const cron = require('node-cron');

const config = require('./config');
const { runRound } = require('./mailer');

// A round can take several minutes because of the jitter delays. This flag stops the
// next hour's cron from starting while the previous one is still working.
let roundInProgress = false;
const tasks = [];

async function guardedRound(reason) {
  if (roundInProgress) {
    console.warn(`[scheduler] round "${reason}" skipped — previous round still running`);
    return null;
  }

  roundInProgress = true;
  try {
    return await runRound(reason);
  } catch (err) {
    console.error(`[scheduler] round failed: ${err.message}`);
    return null;
  } finally {
    roundInProgress = false;
  }
}

function start() {
  const expression = `0 ${config.sendHours.join(',')} * * *`;

  if (!cron.validate(expression)) {
    throw new Error(`Invalid cron expression built from SEND_HOURS: ${expression}`);
  }

  // node-cron v4 auto-starts the task and prevents overlap itself; `guardedRound`
  // additionally covers overlap with manual /run triggers, which cron cannot see.
  const task = cron.schedule(expression, () => guardedRound('scheduled'), {
    name: 'hourly-hr-round',
    timezone: config.timezone,
    noOverlap: true,
  });

  tasks.push(task);

  const perRound = config.accounts.length * config.perAccountPerRound;
  console.log(
    `[scheduler] ${expression} (${config.timezone}) — ` +
      `${config.sendHours.length} rounds/day x ${perRound} mails = ` +
      `${config.sendHours.length * perRound} mails/day across ${config.accounts.length} account(s)`
  );

  return task;
}

async function stop() {
  // v4's stop() may return a promise.
  await Promise.all(tasks.map((t) => t.stop()));
  tasks.length = 0;
}

module.exports = { start, stop, guardedRound, isRunning: () => roundInProgress };
