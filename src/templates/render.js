const config = require('../config');

/**
 * Templates return an array of blocks instead of raw HTML:
 *   ['p', 'some <b>text</b>']
 *   ['ul', ['point one', 'point two']]
 *
 * This module renders those blocks twice — once as Gmail-safe inline-styled HTML,
 * once as plain text. Sending both parts (multipart/alternative) measurably improves
 * inbox placement for cold outreach; HTML-only mail looks like bulk mail.
 */

/**
 * Deliberately plain.
 *
 * An earlier version wrapped the letter in a white card on a grey background with a
 * rounded border and a rule above the signature. In a mail client that reads as a
 * quoted block or a marketing template — exactly the wrong signal for a personal job
 * application. What follows is what Gmail's own compose window produces: Arial, one
 * container div, ordinary paragraphs, no background, no borders, no rules.
 */
const S = {
  body: 'font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#222222;',
  p: 'margin:0 0 12px 0;',
  ul: 'margin:0 0 12px 0;padding-left:24px;',
  li: 'margin:0 0 6px 0;',
  link: 'color:#1155cc;',
};

function stripTags(html) {
  return String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Builds the interpolation context handed to every template. */
function buildVars(hr) {
  const rawName = (hr.Name || '').trim();
  const firstName = rawName ? escapeHtml(rawName.split(/\s+/)[0]) : '';
  // Fallback has to read naturally in every position the templates use it:
  // "roles at X", "join X", "Is X hiring?" — "your company" fits all three.
  const company = escapeHtml((hr.Company || '').trim()) || 'your company';
  const title = escapeHtml((hr.Title || '').trim());

  return {
    ...config.candidate,
    name: escapeHtml(config.candidate.name),
    hrName: escapeHtml(rawName),
    firstName,
    company,
    hasCompany: Boolean((hr.Company || '').trim()),
    title,

    // Deliberately no "Mr./Ms." — the HR list carries names, not titles or pronouns,
    // and guessing wrong on a job application is worse than the plain form.
    // "Dear <Full Name>," is correct and formal in every case.
    greeting: rawName ? `Dear ${escapeHtml(rawName)},` : 'Dear Sir/Madam,',
    teamGreeting: rawName ? `Dear ${escapeHtml(rawName)},` : 'Dear Hiring Team,',
  };
}

function renderBlocksHtml(blocks) {
  return blocks
    .map((block) => {
      const [type, value] = block;
      if (type === 'ul') {
        const items = value.map((li) => `<li style="${S.li}">${li}</li>`).join('');
        return `<ul style="${S.ul}">${items}</ul>`;
      }
      return `<p style="${S.p}">${value}</p>`;
    })
    .join('');
}

function renderBlocksText(blocks) {
  return blocks
    .map((block) => {
      const [type, value] = block;
      if (type === 'ul') return value.map((li) => `  - ${stripTags(li)}`).join('\n');
      return stripTags(value);
    })
    .join('\n\n');
}

/** Strips the scheme so links read the way people actually type them in a signature. */
function bareUrl(url) {
  return String(url).replace(/^https?:\/\//, '').replace(/\/$/, '');
}

// One block of lines separated by <br>, which is how a signature is really typed —
// not a stack of styled paragraphs.
function signatureHtml(v, closing) {
  return [
    `<p style="${S.p}">${closing}</p>`,
    `<p style="${S.p}">`,
    `${v.name}<br/>`,
    `${v.role}<br/>`,
    `${v.phone} | <a href="mailto:${v.email}" style="${S.link}">${v.email}</a><br/>`,
    `<a href="${v.linkedin}" style="${S.link}">${bareUrl(v.linkedin)}</a> | `,
    `<a href="${v.github}" style="${S.link}">${bareUrl(v.github)}</a>`,
    '</p>',
  ].join('');
}

function signatureText(v, closing) {
  return [
    closing,
    '',
    v.name,
    v.role,
    `${v.phone} | ${v.email}`,
    `${bareUrl(v.linkedin)} | ${bareUrl(v.github)}`,
  ].join('\n');
}

/** Renders a template + HR record into { subject, html, text }. */
function render(template, hr) {
  const v = buildVars(hr);
  const blocks = template.body(v);
  const subject = stripTags(template.subject(v)).trim();
  const closing = template.closing || 'Sincerely,';

  const html = [
    `<div style="${S.body}">`,
    renderBlocksHtml(blocks),
    signatureHtml(v, closing),
    '</div>',
  ].join('');

  const text = [renderBlocksText(blocks), '', signatureText(v, closing)].join('\n');

  return { subject, html, text };
}

module.exports = { render, buildVars, escapeHtml, stripTags };
