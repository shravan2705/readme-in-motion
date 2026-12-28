import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import EXAMPLES, { FILES } from '../app/examples.js';

const CLI = fileURLToPath(new URL('../cli.js', import.meta.url));
const run = (cwd, args, input) => spawnSync(process.execPath, [CLI, ...args], { cwd, input, encoding: 'utf8' });
const fresh = () => { const d = mkdtempSync(join(tmpdir(), 'rim-')); writeFileSync(join(d, 'a.txt'), 'A -> B [x]: "hi" & <b>\n'); return d; };

test('writes an SVG and prints one README line', () => {
  const d = fresh(), r = run(d, ['a.txt']);
  assert.equal(r.status, 0, r.stderr); assert.match(readFileSync(join(d, 'a.svg'), 'utf8'), /^<svg /);
  assert.match(r.stdout, /^!\[A to B \\\[x\\\].*\]\(a\.svg\)\n$/);
});
test('--picture writes four files and a picture tag', () => {
  const d = fresh(), r = run(d, ['a.txt', '--picture']);
  assert.deepEqual(readdirSync(d).sort(), ['a-dark.svg', 'a-phone-dark.svg', 'a-phone.svg', 'a.svg', 'a.txt']);
  assert.match(r.stdout, /alt="A to B \[x\] \(&quot;hi&quot; &amp; &lt;b>\)\."/);
});
test('--check notices an old picture', () => {
  const d = fresh();
  assert.equal(run(d, ['a.txt', '--check']).status, 1);
  run(d, ['a.txt']); assert.equal(run(d, ['a.txt', '--check']).status, 0);
  writeFileSync(join(d, 'a.txt'), 'A -> C'); assert.equal(run(d, ['a.txt', '--check']).status, 1);
});
test('reads standard input, and explains mistakes', () => {
  const d = fresh();
  assert.equal(run(d, ['-', '-o', 'x.svg'], 'A -> B').status, 0);
  for (const a of [[], ['-'], ['nope.txt'], ['a.txt', '--theme', 'x'], ['a.txt', '--wat'], ['a.txt', '-o', 'a.txt'], ['a.txt', '-o', 'no/dir.svg']]) {
    const r = run(d, a, ''); assert.equal(r.status, 2, a.join(' ')); assert.ok(r.stderr && !/at .*\.js/.test(r.stderr), r.stderr);
  }
  assert.equal(readFileSync(join(d, 'a.txt'), 'utf8')[0], 'A');
});
test('the examples on the page are the files in examples/', () => {
  for (const [name, file] of Object.entries(FILES)) assert.equal(EXAMPLES[name], readFileSync(new URL(`../examples/${file}.txt`, import.meta.url), 'utf8'));
});
