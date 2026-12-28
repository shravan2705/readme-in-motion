import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { layout } from '../src/layout.js';
import { LIMITS, parse } from '../src/parse.js';
import { render, sourceOf, THEMES } from '../src/render.js';
import { width, wrap } from '../src/text.js';

const edges = (s) => parse(s).edges.map((e) => `${e.from}|${e.type}|${e.to}${e.label ? `|${e.label}` : ''}`);
const labels = (s) => [...parse(s).nodes.values()].map((n) => `${n.label}${n.kind ? `(${n.kind})` : ''}${n.text ? `: ${n.text}` : ''}`);

/** A small strict check that an SVG is well formed: every tag closes, and no stray < or &. */
function wellFormed(svg) {
  const open = [];
  const rest = svg.replace(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g, (_, close, tag, attrs, self) => {
    assert.doesNotMatch(attrs, /&(?!#\d+;)/);
    if (close) assert.equal(open.pop(), tag); else if (!self) open.push(tag);
    return '';
  });
  assert.deepEqual(open, []);
  assert.doesNotMatch(rest, /[<]|&(?!#\d+;)/);
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
}
const safe = (svg) => { assert.doesNotMatch(svg, /<(script|foreignObject|image|a|iframe)\b|\son\w+=|url\(|href="(?!#)/i); };

test('arrows: chains, kinds, labels, several targets', () => {
  assert.deepEqual(edges('A -> B -> C: yes'), ['A|flow|B', 'B|flow|C|yes']);
  assert.deepEqual(edges('A -x B\nA <-> C\nA -- D\nA → E'), ['A|stop|B', 'A|two|C', 'A|plain|D', 'A|flow|E']);
  assert.deepEqual(edges('A + B -> C + D'), ['A|flow|C', 'A|flow|D', 'B|flow|C', 'B|flow|D']);
  assert.deepEqual(labels('My API (main) -> Orders DB (store)\nMy API: does the work'), ['My API(main): does the work', 'Orders DB(store)']);
  assert.deepEqual(edges('front-end -> x-ray -> https://a.example:80'), ['front-end|flow|x-ray', 'x-ray|flow|https://a.example:80']);
  assert.deepEqual(labels('Orders (EU) -> B'), ['Orders (EU)', 'B']);
});

test('arrows: mistakes give a note and never an error', () => {
  assert.match(parse('A ->').notes[0], /Line 1/);
  assert.match(parse('A -> A').notes[0], /points to itself/);
  assert.match(render('theme: nope\nA -> B').notes[0], /no theme/);
  assert.match(render('speed: warp\nA -> B').notes[0], /Speed/);
  assert.deepEqual(parse('# a comment\n// another\n\nA').notes, []);
});

test('mermaid: shapes, labels, chains and groups', () => {
  assert.deepEqual(labels('flowchart LR\nA([User]) --> B{Paid?}\nB --> C[(Orders)]\nD["Say (hi)"]'), ['User(person)', 'Paid?(gate)', 'Orders(store)', 'Say (hi)']);
  assert.deepEqual(edges('graph TD\nA-->B\nB -->|yes| C\nB -- no --> D\nC -.-> E\nD ==> E\nE --- F'), ['A|flow|B', 'B|flow|C|yes', 'B|flow|D|no', 'C|flow|E', 'D|flow|E', 'E|plain|F']);
  assert.deepEqual(edges('graph LR; A --> B & C --> D;'), ['A|flow|B', 'A|flow|C', 'B|flow|D', 'C|flow|D']);
  assert.deepEqual(edges('graph LR\nA -. maybe .-> B\nB --x C\nC <--> D\nD -->|"a | b"| E').slice(0, 3), ['A|flow|B|maybe', 'B|stop|C', 'C|two|D']);
  assert.deepEqual(edges('```mermaid\ngraph LR\nmy-app --> db_1\n```'), ['my-app|flow|db_1']);
  assert.equal(parse('graph TD\nA-->B').down, true);
  assert.equal(parse('flowchart LR\nA-->B').down, false);
  const g = parse('graph TD\nsubgraph Cloud\nA-->B:::hot\nend\nstyle A fill:#f00\nclassDef hot fill:#f00');
  assert.equal(g.edges.length, 1); assert.equal(g.notes.length, 2);
});

test('layout: boxes and labels never overlap, and arrows run forward', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  for (let run = 0; run < 150; run++) {
    const n = 2 + rnd(14), boxes = Array.from({ length: n }, (_, i) => ({ id: `n${i}`, su: 60 + rnd(120), sv: 40 + rnd(70) }));
    const es = Array.from({ length: rnd(n * 2) + 1 }, () => { const l = rnd(4) === 0; return { from: `n${rnd(n)}`, to: `n${rnd(n)}`, su: l ? 30 + rnd(90) : 0, sv: l ? 20 : 0 }; }).filter((e) => e.from !== e.to);
    const r = layout(boxes, es), all = [...boxes.map((b) => ({ ...r.boxes.get(b.id), su: b.su, sv: b.sv })), ...r.lines.flatMap((l, k) => (l.label ? [{ ...l.label, su: es[k].su, sv: es[k].sv }] : []))];
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
      assert.ok(Math.abs(a.u - b.u) >= (a.su + b.su) / 2 - 0.01 || Math.abs(a.v - b.v) >= (a.sv + b.sv) / 2 - 0.01, `run ${run}: overlap`);
    }));
    r.lines.forEach((l, k) => {
      for (const [id, p] of [[es[k].from, l.pts[0]], [es[k].to, l.pts.at(-1)]]) {
        const c = r.boxes.get(id), b = boxes.find((x) => x.id === id);
        assert.ok(Math.abs(Math.abs(p[0] - c.u) - b.su / 2) < 0.01 && Math.abs(p[1] - c.v) <= b.sv / 2, `run ${run}: arrow misses its box`);
      }
    });
  }
});

test('layout: a plain chain is a straight line', () => {
  const r = layout(['a', 'b', 'c', 'd'].map((id, i) => ({ id, su: 90, sv: 48 + i * 10 })), [['a', 'b'], ['b', 'c'], ['c', 'd']].map(([from, to]) => ({ from, to, su: 0, sv: 0 })));
  for (const l of r.lines) assert.ok(Math.abs(l.pts[0][1] - l.pts[1][1]) < 0.01);
});

test('pictures: every example in every theme, mode and direction is a sound SVG', () => {
  for (const f of readdirSync(new URL('../examples/', import.meta.url)).filter((x) => x.endsWith('.txt'))) {
    const s = readFileSync(new URL(`../examples/${f}`, import.meta.url), 'utf8');
    for (const theme of Object.keys(THEMES)) for (const mode of ['auto', 'light', 'dark']) for (const down of [true, false]) {
      const r = render(s, { theme, mode, down });
      wellFormed(r.svg); safe(r.svg); assert.deepEqual(r.notes, [], f); assert.equal(sourceOf(r.svg), s); assert.match(r.svg, /animateMotion/);
      assert.ok(r.svg.length < 60000, `${f}: ${r.svg.length}`);
    }
  }
});

test('pictures: hostile and strange text stays text', () => {
  const bad = ['<script>alert(1)</script> -> "><img src=x onerror=alert(1)>', ']]></style></svg> -> &amp;&lt;x', 'a\u0000b\u0007 -> \uD800c', '你好 -> مرحبا -> 🤖 robot', 'A -> B: </text><a href="https://evil.example">',
    '__proto__ -> constructor -> toString', `${'W'.repeat(400)} -> ${'x '.repeat(300)}`, 'title: </title><script>\nA (gate): </g>', '-> -> ->', ': : :', 'graph LR\nA["<script>x</script>"] --> B[/x', 'graph', '', '\n\n', 'A -- ', '--> B'];
  for (const s of bad) for (const down of [true, false]) { const { svg } = render(s, { down }); wellFormed(svg); safe(svg.replace(/<title[\s\S]*?<\/title>|<metadata>[\s\S]*?<\/metadata>|<text[^>]*>[^<]*<\/text>/g, '')); }
});

test('pictures: random text never breaks it', () => {
  const bits = ['A', 'B', 'Long name here', '->', '-x', '<->', '--', ':', '(gate)', '(', ')', '\n', '\n', '|', '[', ']', '{', '}', '-->', '&', 'graph TD\n', '"', '+', 'title:', '<b>', 'é', '漢'];
  let seed = 11;
  for (let i = 0; i < 1500; i++) {
    let s = i % 3 ? '' : 'graph LR\n';
    for (let k = 0; k < 14; k++) { seed = (seed * 48271) % 2147483647; s += `${bits[seed % bits.length]} `; }
    wellFormed(render(s).svg);
  }
});

test('big input is cut to a size that stays quick', () => {
  const r = render(Array.from({ length: 900 }, (_, i) => `n${i % 97} -> n${(i * 7) % 89}`).join('\n'));
  assert.ok(r.notes.length); const g = parse('A -> B\n'.repeat(5000)); assert.ok(g.edges.length <= LIMITS.edges);
});

test('text: wrapping keeps to the width', () => {
  for (const s of ['a few words that need two lines', 'averyveryverylongwordwithoutanyspacesinside', '漢字漢字漢字漢字漢字漢字漢字漢字', 'path/to/some/file_name-here.js'])
    for (const l of wrap(s, 16, 120, 'bold')) assert.ok(width(l, 16, 'bold') <= 132, l);
});
