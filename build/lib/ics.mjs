// iCalendar (RFC 5545) feed generation, plan section 11.

import { addDays, isIsoDate } from './format.mjs';

const enc = new TextEncoder();

// Escape TEXT values: backslash, semicolon, comma, newline.
export function escapeText(s) {
  return String(s ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

// Fold a content line at 75 octets (UTF-8). Continuation lines start with a
// single space, which counts toward their 75 octets. Never splits a code point.
export function foldLine(line) {
  const parts = [];
  let cur = '';
  let curBytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (curBytes + b > limit) {
      parts.push(cur);
      cur = '';
      curBytes = 0;
      limit = 74; // leading space takes one octet
    }
    cur += ch;
    curBytes += b;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

export function dtstamp(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function ymd(iso) { return iso.replace(/-/g, ''); }

// cal: {prodid, name, stamp: Date, events: [{uid, sequence, date, summary, description, url}]}
export function buildCalendar(cal) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${cal.prodid}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(cal.name)}`,
    'REFRESH-INTERVAL;VALUE=DURATION:P1D',
    'X-PUBLISHED-TTL:P1D',
  ];
  const stamp = dtstamp(cal.stamp);
  for (const ev of cal.events) {
    if (!isIsoDate(ev.date)) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.uid}`,
      `SEQUENCE:${Number.isInteger(ev.sequence) && ev.sequence >= 0 ? ev.sequence : 0}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(ev.date)}`,
      `DTEND;VALUE=DATE:${ymd(addDays(ev.date, 1))}`,
      `SUMMARY:${escapeText(ev.summary)}`,
    );
    if (ev.description) lines.push(`DESCRIPTION:${escapeText(ev.description)}`);
    if (ev.url) lines.push(`URL:${ev.url}`);
    lines.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

// Select calendar events from an elections file: only verified key dates.
export function verifiedKeyDates(elections) {
  const kd = (elections && elections.next_election && elections.next_election.key_dates) || [];
  return kd.filter((k) => k && k.date && k.date.status === 'verified' && isIsoDate(k.date.v));
}

// A city feed (plan-round3 2.6): the city's events and its county's events,
// sorted by date. On the same date the city's events come first; within one
// group the original order is kept.
export function mergeCityCounty(cityEvents, countyEvents) {
  const tagged = [
    ...cityEvents.map((ev, i) => ({ ev, g: 0, i })),
    ...countyEvents.map((ev, i) => ({ ev, g: 1, i })),
  ];
  tagged.sort((a, b) => String(a.ev.date).localeCompare(String(b.ev.date)) || a.g - b.g || a.i - b.i);
  return tagged.map((t) => t.ev);
}
