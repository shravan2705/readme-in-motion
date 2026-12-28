#!/usr/bin/env node
// readme-in-motion diagram.txt  ->  diagram.svg, and the line for your README
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { render, THEMES } from './src/render.js';

const HELP = `Turns arrows or a Mermaid flowchart into an animated SVG for a GitHub README.

  readme-in-motion diagram.txt               writes diagram.svg next to it
  readme-in-motion diagram.txt -o docs/a.svg writes it somewhere else
  readme-in-motion diagram.txt --picture     writes light, dark and phone versions
  readme-in-motion diagram.txt --check       fails if the SVG is missing or out of date

  --theme ${Object.keys(THEMES).join(' | ')}
  --down   run from top to bottom
  Use - as the file name to read from standard input (needs -o).
`;
const fail = (message, code = 2) => { console.error(message); process.exit(code); };

let args;
try {
  args = parseArgs({ allowPositionals: true, options: { out: { type: 'string', short: 'o' }, theme: { type: 'string' }, down: { type: 'boolean' }, picture: { type: 'boolean' }, check: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
} catch (e) { fail(`${e.message}\n\n${HELP}`); }
const { values: v, positionals: files } = args;
if (v.help) { console.log(HELP); process.exit(0); }
if (files.length !== 1) fail(HELP);
if (v.theme && !THEMES[v.theme]) fail(`There's no theme called "${v.theme}". Try ${Object.keys(THEMES).join(', ')}.`);
if (files[0] === '-' && !v.out) fail('Reading from standard input needs -o, so I know where to write.');

let source;
try { source = readFileSync(files[0] === '-' ? 0 : files[0], 'utf8'); } catch (e) { fail(`Can't read ${files[0]}: ${e.code}`); }
const out = v.out || files[0].replace(/\.\w+$/, '') + '.svg';
if (out === files[0]) fail('The output would replace your text file. Use -o to choose another name.');
const stem = out.replace(/\.svg$/i, '');
const base = { theme: v.theme, ...(v.down ? { down: true } : {}) };
const jobs = v.picture
  ? [['', { mode: 'light' }], ['-dark', { mode: 'dark' }], ['-phone', { mode: 'light', down: true }], ['-phone-dark', { mode: 'dark', down: true }]].map(([s, o]) => [`${stem}${s}.svg`, render(source, { ...base, ...o })])
  : [[out, render(source, base)]];

for (const note of jobs[0][1].notes) console.error(`Note: ${note}`);
if (v.check) {
  const old = jobs.filter(([f, r]) => { try { return readFileSync(f, 'utf8') !== r.svg; } catch { return true; } }).map(([f]) => f);
  if (old.length) fail(`Out of date: ${old.join(', ')}. Run the same command without --check.`, 1);
  console.log('Up to date.'); process.exit(0);
}
try { for (const [f, r] of jobs) writeFileSync(f, r.svg); } catch (e) { fail(`Can't write ${e.path}: ${e.code}`); }
const alt = jobs[0][1].alt, html = alt.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
console.error(`Wrote ${jobs.map(([f]) => basename(f)).join(', ')}. Put this in your README, with the path from the README to the file:\n`);
console.log(v.picture ? `<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="${stem}-phone-dark.svg">
  <source media="(max-width: 600px)" srcset="${stem}-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="${stem}-dark.svg">
  <img src="${stem}.svg" alt="${html}">
</picture>` : `![${alt.replace(/[[\]\\]/g, '\\$&')}](${out})`);
