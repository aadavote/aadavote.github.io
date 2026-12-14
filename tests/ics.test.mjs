import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeText, foldLine, buildCalendar, verifiedKeyDates } from '../build/lib/ics.mjs';
import { fixtureBuild, read } from './helpers.mjs';

const enc = new TextEncoder();

test('escaping of backslash, semicolon, comma and newline', () => {
  assert.equal(escapeText('a\\b;c,d\ne'), 'a\\\\b\\;c\\,d\\ne');
  assert.equal(escapeText('x\r\ny'), 'x\\ny');
});

test('folding at 75 octets never splits a multi-byte character', () => {
  const ascii = 'SUMMARY:' + 'a'.repeat(200);
  const lines = foldLine(ascii).split('\r\n');
  assert.ok(lines.length > 2);
  for (const l of lines) assert.ok(enc.encode(l).length <= 75, `line too long: ${enc.encode(l).length}`);
  assert.ok(lines.slice(1).every((l) => l.startsWith(' ')));
  assert.equal(lines.map((l, i) => (i ? l.slice(1) : l)).join(''), ascii);

  const cjk = 'SUMMARY:' + '選舉日期提醒'.repeat(20) + '😀'.repeat(10);
  const parts = foldLine(cjk).split('\r\n');
  for (const l of parts) {
    assert.ok(enc.encode(l).length <= 75);
    assert.ok(!l.includes('�'));
  }
  assert.equal(parts.map((l, i) => (i ? l.slice(1) : l)).join(''), cjk, 'unfolding restores the text');
  assert.equal(foldLine('SHORT:x'), 'SHORT:x');
});

test('calendar uses CRLF, all-day events, stable UID and SEQUENCE from rev', () => {
  const ics = buildCalendar({
    prodid: '-//t//en//EN', name: 'Test, calendar', stamp: new Date(Date.UTC(2026, 11, 13, 1, 2, 3)),
    events: [{ uid: 'xx-a-2027-general-election_day@suffix', sequence: 2, date: '2027-12-31', summary: 'Election Day: X; Y', description: 'line1\nline2', url: 'https://example.org/' }],
  });
  assert.ok(ics.endsWith('\r\n'));
  assert.ok(!/[^\r]\n/.test(ics), 'every newline is CRLF');
  const lines = ics.split('\r\n');
  for (const k of ['BEGIN:VCALENDAR', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'REFRESH-INTERVAL;VALUE=DURATION:P1D', 'X-PUBLISHED-TTL:P1D', 'END:VCALENDAR']) {
    assert.ok(lines.includes(k), k);
  }
  assert.ok(lines.includes('X-WR-CALNAME:Test\\, calendar'));
  assert.ok(lines.includes('UID:xx-a-2027-general-election_day@suffix'));
  assert.ok(lines.includes('SEQUENCE:2'));
  assert.ok(lines.includes('DTSTAMP:20261213T010203Z'));
  assert.ok(lines.includes('DTSTART;VALUE=DATE:20271231'));
  assert.ok(lines.includes('DTEND;VALUE=DATE:20280101'), 'DTEND is the next day, across a year boundary');
  assert.ok(lines.includes('SUMMARY:Election Day: X\\; Y'));
  assert.ok(lines.includes('DESCRIPTION:line1\\nline2'));
});

test('only verified key dates are selected', () => {
  const el = { next_election: { key_dates: [
    { id: 'a', date: { v: '2027-01-01', src: ['s1'], status: 'verified' } },
    { id: 'b', date: { v: null, src: [], status: 'unverified' } },
    { id: 'c', date: { v: '2027-01-02', src: ['s1'], status: 'secondary' } },
    { id: 'd', date: { v: 'not-a-date', src: ['s1'], status: 'verified' } },
  ] } };
  assert.deepEqual(verifiedKeyDates(el).map((k) => k.id), ['a']);
  assert.deepEqual(verifiedKeyDates(null), []);
});

test('built feeds: unverified dates are excluded, UIDs stable across languages and builds', () => {
  const { out } = fixtureBuild();
  const en = read(out, 'cal/en/xx-alpha.ics');
  assert.ok(en.includes('UID:xx-alpha-2027-primary-dem-registration_deadline@da-voter-guide'));
  assert.ok(en.includes('SEQUENCE:1'));
  assert.ok(!en.includes('early_voting_start'), 'unverified date not in feed');
  assert.ok(!en.includes('xx-alpha-2027-general-registration_deadline'), 'unverified date not in feed');
  assert.equal((en.match(/BEGIN:VEVENT/g) || []).length, 4);
  const zh = read(out, 'cal/zh-hans/xx-alpha.ics');
  const uids = (s) => (s.match(/^UID:.*$/gm) || []).sort();
  assert.deepEqual(uids(zh), uids(en));
  // A pending jurisdiction still gets a feed with only the header.
  const fox = read(out, 'cal/en/xx-foxtrot.ics');
  assert.ok(fox.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(!fox.includes('BEGIN:VEVENT'));
  for (const line of en.split('\r\n')) assert.ok(enc.encode(line).length <= 75);
});
