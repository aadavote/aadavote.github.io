// Auto-escaping HTML template helper.
// html`...${value}...` escapes every interpolated value unless it is a Raw
// (returned by html`` itself or by raw()). Arrays are joined; null, undefined
// and false render as nothing.

export class Raw {
  constructor(s) { this.s = String(s); }
  toString() { return this.s; }
}

export function raw(s) {
  return s instanceof Raw ? s : new Raw(s);
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESC[c]);
}

function renderVal(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(renderVal).join('');
  return esc(v);
}

export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += renderVal(vals[i]) + strings[i + 1];
  return new Raw(out);
}

export function join(items, sep = '') {
  return new Raw(items.map(renderVal).join(renderVal(sep)));
}

export function toText(v) {
  if (v instanceof Raw) return v.s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  return v === null || v === undefined ? '' : String(v);
}
