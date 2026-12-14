// Restricted Markdown subset (plan 5.11): headings (# to ####), paragraphs,
// unordered (- or *) and ordered (1.) lists, links [text](url), **bold**,
// pipe tables, and {{placeholder}}. Raw HTML is not allowed.

import { esc } from './render.mjs';

const PLACEHOLDER = /\{\{\s*([a-z0-9_]+)\s*\}\}/g;

export function placeholders(md) {
  return [...String(md).matchAll(PLACEHOLDER)].map((m) => m[1]);
}

// Returns a list of problems (empty when the text is inside the subset).
export function validate(md) {
  const errors = [];
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((line, i) => {
    const n = i + 1;
    if (/<\/?[a-zA-Z!][^>]*>/.test(line)) errors.push(`line ${n}: raw HTML is not allowed`);
    if (/^\s*```/.test(line) || /^ {4,}\S/.test(line) && !/^\s*([-*]|\d+\.)\s/.test(line)) errors.push(`line ${n}: code blocks are not allowed`);
    if (/!\[[^\]]*\]\(/.test(line)) errors.push(`line ${n}: images are not allowed`);
    if (/^\s*>/.test(line)) errors.push(`line ${n}: blockquotes are not allowed`);
    if (/^#{5,}\s/.test(line)) errors.push(`line ${n}: headings deeper than #### are not allowed`);
    for (const m of line.matchAll(/\[([^\]]*)\]\(([^)\s]*)\)/g)) {
      if (!safeUrl(m[2])) errors.push(`line ${n}: link target not allowed: ${m[2]}`);
    }
  });
  return errors;
}

export function safeUrl(url) {
  const u = String(url).trim();
  if (!u) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return /^(https?:|mailto:)/i.test(u);
  return !u.startsWith('//');
}

// values: {name: {html, block}} or {name: string}. Unknown placeholders render empty.
function phValue(values, name) {
  const v = values && Object.prototype.hasOwnProperty.call(values, name) ? values[name] : '';
  if (v && typeof v === 'object' && 'html' in v) return v;
  return { html: esc(v === null || v === undefined ? '' : v), block: false };
}

export function inline(text, values = {}) {
  // Tokenise placeholders and links first so their contents are not re-escaped.
  const out = [];
  let rest = String(text);
  const re = /\{\{\s*([a-z0-9_]+)\s*\}\}|\[([^\]]+)\]\(([^)\s]+)\)/;
  while (rest.length) {
    const m = re.exec(rest);
    if (!m) { out.push(bold(esc(rest))); break; }
    if (m.index > 0) out.push(bold(esc(rest.slice(0, m.index))));
    if (m[1]) out.push(phValue(values, m[1]).html);
    else {
      const url = m[3];
      const label = inline(m[2], values);
      if (!safeUrl(url)) out.push(label);
      else {
        const ext = /^https?:/i.test(url);
        out.push(`<a href="${esc(url)}"${ext ? ' rel="noopener noreferrer"' : ''}>${label}</a>`);
      }
    }
    rest = rest.slice(m.index + m[0].length);
  }
  return out.join('');
}

function bold(escaped) {
  return escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => c.trim());
}

// opts.headingOffset shifts heading levels; opts.firstHeading receives the
// text of the first level-1 heading (used for the page title).
export function render(md, values = {}, opts = {}) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let title = null;
  const off = opts.headingOffset || 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = Math.min(6, h[1].length + off);
      if (h[1].length === 1 && title === null) title = h[2].trim();
      out.push(`<h${level}>${inline(h[2].trim(), values)}</h${level}>`);
      i++; continue;
    }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(splitRow(lines[i])); i++; }
      out.push('<div class="table-wrap"><table><thead><tr>' +
        head.map((c) => `<th scope="col">${inline(c, values)}</th>`).join('') + '</tr></thead><tbody>' +
        rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c, values)}</td>`).join('') + '</tr>').join('') +
        '</tbody></table></div>');
      continue;
    }
    const li = /^\s*([-*]|\d+\.)\s+(.*)$/;
    if (li.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && li.test(lines[i]) && /^\s*\d+\./.test(lines[i]) === ordered) {
        let text = li.exec(lines[i])[2];
        i++;
        while (i < lines.length && lines[i].trim() && !li.test(lines[i]) && /^\s{2,}/.test(lines[i])) { text += ' ' + lines[i].trim(); i++; }
        items.push(`<li>${inline(text, values)}</li>`);
      }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4})\s/.test(lines[i]) && !li.test(lines[i]) && !/^\s*\|/.test(lines[i])) {
      para.push(lines[i].trim()); i++;
    }
    const text = para.join(' ');
    const solo = /^\{\{\s*([a-z0-9_]+)\s*\}\}$/.exec(text);
    if (solo && phValue(values, solo[1]).block) out.push(phValue(values, solo[1]).html);
    else if (solo && !phValue(values, solo[1]).html) { /* empty placeholder: drop paragraph */ }
    else out.push(`<p>${inline(text, values)}</p>`);
  }
  if (opts.onTitle) opts.onTitle(title);
  return out.join('\n');
}

export function firstHeading(md) {
  const m = /^#\s+(.+)$/m.exec(String(md));
  return m ? m[1].replace(PLACEHOLDER, '').trim() : null;
}
