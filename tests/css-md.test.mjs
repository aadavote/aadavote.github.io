import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, validate, inline } from '../build/lib/md.mjs';
import { html, raw, esc } from '../build/lib/render.mjs';
import { markerCss } from '../build/build.mjs';
import { markerClass } from '../src/templates/index-section.mjs';
import { ROOT } from './helpers.mjs';

function physical(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const hits = [];
  const patterns = [
    /(^|[;{\s])(left|right)\s*:/gi, // left: / right:
    /-(left|right)\b/gi, // margin-left, border-top-right-radius, padding-right
    /:\s*(left|right)\b/gi, // text-align: left, float: right, clear: left
  ];
  for (const re of patterns) for (const m of body.matchAll(re)) hits.push(m[0].trim());
  return hits;
}

test('stylesheet uses logical properties only', () => {
  const src = readFileSync(join(ROOT, 'src', 'assets', 'site.css'), 'utf8');
  assert.deepEqual(physical(src), []);
  assert.deepEqual(physical(markerCss()), []);
  assert.deepEqual(physical('a { margin-left: 1px; text-align: right; left: 0 }').length, 3, 'the check itself works');
  assert.ok(!/@import|@font-face|url\(/i.test(src), 'no external fonts or resources');
});

test('index marker classes cover 1.0 to 5.0 in steps of 0.1', () => {
  assert.equal(markerClass(1), 'ix-p0');
  assert.equal(markerClass(5), 'ix-p40');
  assert.equal(markerClass(2.3), 'ix-p13');
  assert.equal(markerClass(9), 'ix-p40');
  assert.ok(markerCss().includes('.ix-p13 { inset-inline-start: 32.5%; }'));
});

test('render helper escapes interpolations', () => {
  assert.equal(String(html`<p title="${'"x"'}">${'<b>&'}</p>`), '<p title="&quot;x&quot;">&lt;b&gt;&amp;</p>');
  assert.equal(String(html`${raw('<i>ok</i>')}${null}${false}${[1, 2]}`), '<i>ok</i>12');
  assert.equal(esc("'"), '&#39;');
});

test('Markdown subset renders headings, lists, links, bold, tables and placeholders', () => {
  const md = '# Title\n\nPara with **bold** and [a link](https://example.org/x) and {{n}}.\n\n- one\n- two\n\n1. first\n2. second\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n{{block}}\n';
  const out = render(md, { n: 'five', block: { html: '<div id="blk"></div>', block: true } });
  assert.ok(out.includes('<h1>Title</h1>'));
  assert.ok(out.includes('<strong>bold</strong>'));
  assert.ok(out.includes('<a href="https://example.org/x" rel="noopener noreferrer">a link</a>'));
  assert.ok(out.includes('and five.'));
  assert.ok(out.includes('<ul><li>one</li><li>two</li></ul>'));
  assert.ok(out.includes('<ol><li>first</li><li>second</li></ol>'));
  assert.ok(out.includes('<th scope="col">A</th>') && out.includes('<td>2</td>'));
  assert.ok(out.includes('<div id="blk"></div>') && !out.includes('<p><div'));
  assert.equal(inline('<script>'), '&lt;script&gt;', 'text is escaped');
  assert.ok(!inline('[x](javascript:alert(1))').includes('<a'), 'unsafe link is not linked');
});

test('Markdown validator rejects raw HTML, images, code and unsafe links', () => {
  assert.deepEqual(validate('# Ok\n\nText [l](../x/) and [m](mailto:a@example.org).'), []);
  assert.ok(validate('<b>x</b>').length);
  assert.ok(validate('![img](a.png)').length);
  assert.ok(validate('```\ncode\n```').length);
  assert.ok(validate('[x](javascript:alert(1))').length);
  assert.ok(validate('> quote').length);
});

test('English long-form pages are inside the subset and privacy.md covers plan 12.6', () => {
  for (const slug of ['methodology', 'privacy', 'about', 'not-covered']) {
    assert.deepEqual(validate(readFileSync(join(ROOT, 'i18n', 'en', 'pages', `${slug}.md`), 'utf8')), [], slug);
  }
  const p = readFileSync(join(ROOT, 'i18n', 'en', 'pages', 'privacy.md'), 'utf8');
  const items = {
    '1 what is collected': [/## What is collected/, /\| sid \|/, /\| seq \|/, /\| lang \|/, /\| bl \|/, /\| dc \|/, /\| ref \|/, /\| p \|/, /\| v \|/, /\| n \|/, /country, state and city/],
    '2 what is not collected': [/## What is not collected/, /IP addresses/, /precise location/, /Names, email addresses/, /anything you type/, /beyond one browser tab/, /Cookies/],
    '3 why': [/## Why/, /academic research/],
    '4 retention': [/\{\{retention_months\}\} months/],
    '5 who can see': [/## Who can see the data/, /institutional review board/, /Cloudflare/, /\{\{min_cell\}\}/],
    '6 how to turn off': [/## Turn statistics off/, /\{\{stats_toggle\}\}/, /Global Privacy Control/, /Do Not Track/],
    '7 browser storage': [/lang_pref/, /stats_optout/, /stats_optin/, /stats_notice_seen/, /\*\*sid\*\*/, /\*\*seq\*\*/, /session storage/],
    '8 hosting': [/## Hosting/, /GitHub Pages/, /do not have access to those logs/],
    '9 status line first': [/^# Privacy\s+\{\{stats_status\}\}/],
  };
  for (const [item, res] of Object.entries(items)) for (const re of res) assert.match(p, re, item);
});

test('English text contains no recommendation, endorsement or loaded wording', () => {
  const files = ['ui.json', 'pages/methodology.md', 'pages/privacy.md', 'pages/about.md', 'pages/not-covered.md'];
  const text = files.map((f) => readFileSync(join(ROOT, 'i18n', 'en', f), 'utf8')).join('\n').toLowerCase();
  for (const phrase of ['soft on crime', 'tough on crime', 'we recommend', 'we endorse', 'you should vote', 'we urge', 'best candidate', 'worst candidate', 'progressive prosecutor', 'radical', 'dangerous']) {
    assert.ok(!text.includes(phrase), phrase);
  }
  assert.ok(!/—/.test(text), 'no em dashes in prose');
});
