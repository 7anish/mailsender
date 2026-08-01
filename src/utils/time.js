const config = require('../config');

/** 'YYYY-MM-DD' for the configured timezone — the quota bucket key. */
function dayKey(date = new Date(), timezone = config.timezone) {
  // 'en-CA' formats as YYYY-MM-DD, which sorts correctly as a string.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** 'HH:mm' in the configured timezone, for logging. */
function clock(date = new Date(), timezone = config.timezone) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

module.exports = { dayKey, clock, sleep, randomBetween };
