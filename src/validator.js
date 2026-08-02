const dns = require('dns/promises');

const config = require('./config');

/**
 * Pre-send deliverability check: syntax, then a DNS lookup proving the domain
 * actually accepts mail.
 *
 * The verdict is deliberately TRI-STATE:
 *   valid === true   the domain can receive mail (MX, or an A record per RFC 5321)
 *   valid === false  definitively undeliverable (bad syntax, typo'd or dead domain)
 *   valid === null   UNKNOWN — the resolver timed out or failed
 *
 * `null` must never block a send and must never be written to the database as
 * `false`. A flaky DNS resolver is not evidence that an address is bad, and
 * silently marking thousands of good contacts dead would be unrecoverable.
 *
 * What this cannot do: prove a *mailbox* exists. `someone@realcompany.com` for a
 * person who left the company has perfect MX and will still bounce. Catching
 * those needs the bounce NDRs read back over IMAP.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const OK_TTL_MS = config.mxCacheTtlDays * DAY_MS;
// Unknown verdicts expire fast so a momentary DNS blip is not cached for a week.
const UNKNOWN_TTL_MS = 60 * 1000;

// Local part per RFC 5322 dot-atom. The (?:\.…)* shape is what rejects leading,
// trailing and consecutive dots — no separate check needed.
const LOCAL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
// At least two labels, each 1-63 chars, no leading/trailing hyphen, alphabetic TLD.
const DOMAIN_RE = /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

/** Domains that resolve fine but are almost certainly a misspelling of a real one. */
const TYPO_DOMAINS = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmil.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gnail.com': 'gmail.com',
  'yahho.com': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'yahoo.co': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'hotmial.com': 'hotmail.com',
  'hotmail.co': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'homail.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outlook.co': 'outlook.com',
  'outllook.com': 'outlook.com',
  'oulook.com': 'outlook.com',
  'rediffmail.co': 'rediffmail.com',
  'rediff.co': 'rediff.com',
};

/** domain -> { valid, code, reason, at } */
const domainCache = new Map();
/** domain -> in-flight promise, so N addresses on one domain cost one lookup. */
const inFlight = new Map();

/**
 * Resolver plumbing.
 *
 * dns.resolveMx() speaks DNS directly through c-ares rather than asking the OS, so it
 * uses whatever nameservers c-ares picked up at startup. On a host where that config is
 * stale or points at a local resolver that is not running, EVERY lookup returns
 * ECONNREFUSED — the validator would answer `unknown` forever and quietly do nothing.
 * (dns.lookup() keeps working in that situation, which makes it easy to miss.)
 *
 * So: if the configured resolver cannot be reached, retry once against public servers
 * and latch onto them for the rest of the process.
 */
const FALLBACK_SERVERS = ['1.1.1.1', '8.8.8.8'];

function makeResolver(servers) {
  const r = new dns.Resolver({ timeout: config.dnsTimeoutMs, tries: 2 });
  if (servers && servers.length) r.setServers(servers);
  return r;
}

let resolver = makeResolver(config.dnsServers);
// Explicitly configured servers are the operator's choice — never override them.
let resolverLatched = config.dnsServers.length > 0;

/** Transport-level failure (nobody answered) as opposed to a real negative answer. */
function isTransportFailure(err) {
  const code = err && err.code;
  return (
    code === 'ECONNREFUSED' ||
    code === 'ETIMEOUT' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'ECANCELLED' ||
    code === 'ESERVFAIL' ||
    code === 'EREFUSED' ||
    code === 'EAI_AGAIN'
  );
}

/** Runs `query(resolver)`, switching to public DNS once if the current resolver is unreachable. */
async function withResolver(query) {
  try {
    return await query(resolver);
  } catch (err) {
    if (resolverLatched || !isTransportFailure(err)) throw err;

    const fallback = makeResolver(FALLBACK_SERVERS);
    try {
      const result = await query(fallback);
      resolver = fallback;
      resolverLatched = true;
      console.warn(
        `[validator] system DNS unreachable (${err.code}); using ${FALLBACK_SERVERS.join(', ')} for MX lookups`
      );
      return result;
    } catch (fallbackErr) {
      // A real negative answer from the fallback still proves the fallback works.
      if (!isTransportFailure(fallbackErr)) {
        resolver = fallback;
        resolverLatched = true;
        console.warn(
          `[validator] system DNS unreachable (${err.code}); using ${FALLBACK_SERVERS.join(', ')} for MX lookups`
        );
      }
      throw fallbackErr;
    }
  }
}

/** Strips `Name <addr>` wrappers, whitespace and case. */
function normalize(raw) {
  let value = String(raw == null ? '' : raw).trim();
  const angled = value.match(/<([^>]*)>/);
  if (angled) value = angled[1].trim();
  return value.toLowerCase();
}

/** `dns/promises` has no timeout option, so race it against one. */
function withTimeout(promise, label, domain) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} lookup for ${domain} timed out after ${config.dnsTimeoutMs}ms`);
      err.code = 'ETIMEOUT';
      reject(err);
    }, config.dnsTimeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** "This domain has no such record" vs "I could not find out" — the whole tri-state hinges on this. */
function isAbsence(err) {
  const code = err && err.code;
  return code === 'ENOTFOUND' || code === 'NXDOMAIN' || code === 'ENODATA';
}

/** Never throws; every failure mode becomes a verdict. */
async function resolveDomain(domain) {
  try {
    const records = await withTimeout(withResolver((r) => r.resolveMx(domain)), 'MX', domain);
    // RFC 7505: a single "." exchange is an explicit "this domain accepts no mail".
    const usable = (records || []).filter((r) => r.exchange && r.exchange !== '.');

    if (usable.length) {
      const best = usable.sort((a, b) => a.priority - b.priority)[0];
      return { valid: true, code: 'mx', reason: `MX ${best.exchange}` };
    }
    if (records && records.length) {
      return { valid: false, code: 'null-mx', reason: `${domain} publishes a null MX and accepts no mail` };
    }
    // Empty array: fall through to the A/AAAA fallback below.
  } catch (err) {
    if (err.code === 'ENOTFOUND' || err.code === 'NXDOMAIN') {
      return { valid: false, code: 'nxdomain', reason: `domain ${domain} does not exist` };
    }
    if (!isAbsence(err)) {
      return { valid: null, code: 'dns-unknown', reason: `MX lookup failed for ${domain}: ${err.code || err.message}` };
    }
    // ENODATA means the domain exists but has no MX — legal, keep going.
  }

  // RFC 5321 implicit MX: a domain with an address record is still a mail destination.
  let unknownReason = null;
  const fallbacks = [
    { label: 'A', run: () => withResolver((r) => r.resolve4(domain)) },
    { label: 'AAAA', run: () => withResolver((r) => r.resolve6(domain)) },
  ];

  for (const { label, run } of fallbacks) {
    try {
      const addrs = await withTimeout(run(), label, domain);
      if (addrs && addrs.length) {
        return { valid: true, code: 'implicit-mx', reason: `no MX, but ${domain} has an ${label} record` };
      }
    } catch (err) {
      if (!isAbsence(err)) {
        unknownReason = `${label} lookup failed for ${domain}: ${err.code || err.message}`;
      }
    }
  }

  if (unknownReason) return { valid: null, code: 'dns-unknown', reason: unknownReason };
  return { valid: false, code: 'no-mx', reason: `domain ${domain} has no MX or address records` };
}

/** Cached, de-duplicated domain lookup. */
async function checkDomain(domain) {
  const cached = domainCache.get(domain);
  if (cached) {
    const ttl = cached.valid === null ? UNKNOWN_TTL_MS : OK_TTL_MS;
    if (Date.now() - cached.at < ttl) {
      return { valid: cached.valid, code: cached.code, reason: cached.reason };
    }
  }

  const pending = inFlight.get(domain);
  if (pending) return pending;

  const promise = resolveDomain(domain)
    .then((result) => {
      domainCache.set(domain, { ...result, at: Date.now() });
      return result;
    })
    .finally(() => inFlight.delete(domain));

  inFlight.set(domain, promise);
  return promise;
}

/**
 * @returns {Promise<{email: string, valid: boolean|null, code: string, reason: string}>}
 */
async function validateEmail(raw) {
  const email = normalize(raw);

  const bad = (code, reason) => ({ email, valid: false, code, reason });

  if (!email) return bad('syntax', 'empty address');
  if (email.length > 254) return bad('syntax', 'address longer than 254 characters');

  const at = email.lastIndexOf('@');
  if (at < 1 || at === email.length - 1) return bad('syntax', 'address must be local@domain');

  const local = email.slice(0, at);
  const domain = email.slice(at + 1);

  if (local.length > 64) return bad('syntax', 'local part longer than 64 characters');
  if (!LOCAL_RE.test(local)) return bad('syntax', `invalid local part "${local}"`);
  if (domain.length > 255 || !DOMAIN_RE.test(domain)) return bad('syntax', `invalid domain "${domain}"`);

  const suggestion = TYPO_DOMAINS[domain];
  if (suggestion) return bad('typo-domain', `domain ${domain} looks like a typo of ${suggestion}`);

  const result = await checkDomain(domain);
  return { email, valid: result.valid, code: result.code, reason: result.reason };
}

/** Bounded-concurrency wrapper for bulk work; results keep input order. */
async function validateMany(emails, { concurrency = 10 } = {}) {
  const results = new Array(emails.length);
  let cursor = 0;

  const workerCount = Math.max(1, Math.min(concurrency, emails.length));
  const workers = Array.from({ length: workerCount }, async () => {
    for (let i = cursor++; i < emails.length; i = cursor++) {
      results[i] = await validateEmail(emails[i]);
    }
  });

  await Promise.all(workers);
  return results;
}

module.exports = {
  validateEmail,
  validateMany,
  normalize,
  TYPO_DOMAINS,
  _cacheSize: () => domainCache.size,
  _clearCache: () => domainCache.clear(),
};
