// text in, one self-contained SVG out. No scripts, no fonts, no links to anywhere, so GitHub plays it in a README.
import { layout } from './layout.js';
import { parse } from './parse.js';
import { draw, escape, width, wrap } from './text.js';

// bg, ink, muted text, lines, box, box edge, main box, text on it, gate, text on it, moving dots
export const THEMES = {
  lagoon: { light: '#ffffff #10303b #4a6670 #8fa9b1 #f1f6f7 #b4c6cc #0c4a5c #ffffff #f2b544 #2b1d00 #0b8f7f', dark: '#0d1117 #e8f1f3 #9db4bb #56717a #16262d #38515a #1c7189 #ffffff #f2b544 #2b1d00 #4fd1b8' },
  sunset: { light: '#ffffff #3a1630 #7a5468 #c9a3b0 #fff3ee #ecc4b6 #b3264a #ffffff #ffb03a #3a1600 #e8552d', dark: '#0d1117 #ffeef0 #d0a9b5 #7b5363 #2a1620 #5c3444 #c93a5e #ffffff #ffb03a #3a1600 #ff8a5c' },
  grape: { light: '#ffffff #241a4d #625a85 #aca3d4 #f5f2ff #cdc3f2 #5b3fd1 #ffffff #ffc629 #241a4d #e0447c', dark: '#0d1117 #f0ecff #afa6d6 #625a92 #1c1836 #443b78 #6d50e6 #ffffff #ffc629 #241a4d #ff7fab' },
  ink: { light: '#ffffff #15171a #5b6169 #a2a8b0 #f5f6f7 #ccd1d6 #15171a #ffffff #d9dde2 #15171a #2563eb', dark: '#0d1117 #f0f2f5 #a3abb5 #5c6570 #181d24 #3a434e #e6e9ed #15171a #4a5461 #ffffff #6ea8ff' },
};
const VARS = ['bg', 'ink', 'mut', 'line', 'box', 'edge', 'main', 'onm', 'gate', 'ong', 'dot'];
const STOP = { light: '#cc2f22', dark: '#ff7a66' };
const SPEED = { slow: 70, normal: 115, fast: 190 };
const n = (v) => String(+v.toFixed(1));

/** options: { mode: 'auto' | 'light' | 'dark', down, theme }. Returns { svg, notes, width, height, alt }. */
export function render(source, options = {}) {
  const g = parse(source), down = options.down ?? g.down, mode = options.mode || 'auto';
  let theme = options.theme || g.theme || 'lagoon';
  if (!THEMES[theme]) { g.note(`There's no theme called "${theme}". Try ${Object.keys(THEMES).join(', ')}.`); theme = 'lagoon'; }
  if (g.speed && !SPEED[g.speed]) g.note(`Speed can be ${Object.keys(SPEED).join(', ')}.`);
  const speed = SPEED[g.speed] || SPEED.normal;

  // ---- measure
  const boxes = [...g.nodes.values()].map((b) => {
    const t = wrap(b.label, 16, 150, 'bold'), d = b.text ? wrap(b.text, 13, 160, 'body', 5) : [], cap = b.kind === 'store' ? 12 : 0;
    const w = Math.max(88, ...t.map((l) => width(l, 16, 'bold')), ...d.map((l) => width(l, 13, 'body'))) + (b.kind === 'person' ? 38 : 30);
    const h = Math.max(48, t.length * 20 + (d.length ? d.length * 17 + 4 : 0) + 24) + cap;
    return { ...b, t, d, w, h, cap, su: down ? h : w, sv: down ? w : h };
  });
  const edges = g.edges.map((e) => {
    const l = e.label ? wrap(e.label, 13, 130, 'body', 3) : [], w = l.length ? Math.max(...l.map((x) => width(x, 13, 'body'))) + 10 : 0, h = l.length * 16 + 4;
    return { ...e, l, w, h, su: l.length ? (down ? h : w) : 0, sv: down ? w : h };
  });
  const place = layout(boxes, edges, down ? 34 : 42, down ? 28 : 24), xy = (u, v) => (down ? [v, u] : [u, v]);
  for (const b of boxes) { const p = place.boxes.get(b.id); [b.x, b.y] = xy(p.u, p.v); }

  // ---- arrows as curves
  const curves = edges.map((e, k) => {
    const p = place.lines[k].pts.map(([u, v]) => xy(u, v)), segs = [];
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], m = down ? [[a[0], (a[1] + b[1]) / 2], [b[0], (a[1] + b[1]) / 2]] : [[(a[0] + b[0]) / 2, a[1]], [(a[0] + b[0]) / 2, b[1]]];
      segs.push([a, ...m, b]);
    }
    return segs;
  });
  const pathOf = (segs, dx, dy, start = 'M') => `${start}${n(segs[0][0][0] + dx)} ${n(segs[0][0][1] + dy)}` + segs.map(([, a, b, c]) => `C${[a, b, c].map(([x, y]) => `${n(x + dx)} ${n(y + dy)}`).join(' ')}`).join('');
  const turned = (segs) => segs.map(([a, b, c, d]) => [d, c, b, a]).reverse();
  const long = (segs) => segs.reduce((sum, [a, b, c, d]) => {
    let len = 0, last = a;
    for (let i = 1; i <= 8; i++) { const t = i / 8, s = 1 - t, q = [0, 1].map((k) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]); len += Math.hypot(q[0] - last[0], q[1] - last[1]); last = q; }
    return sum + len;
  }, 0);

  // ---- picture size
  const pad = 20, xs = [], ys = [];
  for (const b of boxes) { xs.push(b.x - b.w / 2, b.x + b.w / 2); ys.push(b.y - b.h / 2, b.y + b.h / 2); }
  for (const s of curves.flat()) for (const [x, y] of s) { xs.push(x); ys.push(y); }
  edges.forEach((e, k) => { const l = place.lines[k].label; if (l) { const [x, y] = xy(l.u, l.v); xs.push(x - e.w / 2, x + e.w / 2); ys.push(y - e.h / 2, y + e.h / 2); } });
  if (!boxes.length) { xs.push(0, 320); ys.push(0, 60); }
  const bodyW = Math.max(...xs) - Math.min(...xs), title = g.title ? wrap(g.title, 20, Math.max(280, bodyW), 'bold', 2) : [];
  const W = Math.ceil(Math.max(bodyW, ...title.map((l) => width(l, 20, 'bold'))) + pad * 2), top = pad + title.length * 25 + (title.length ? 12 : 0), H = Math.ceil(Math.max(...ys) - Math.min(...ys) + top + pad);
  const dx = (W - bodyW) / 2 - Math.min(...xs), dy = top - Math.min(...ys);

  // ---- draw
  const defs = new Map(), out = [];
  title.forEach((l, i) => out.push(draw(defs, W / 2, pad + 17 + i * 25, l, 20, 'bold', 'ink')));
  const tip = ([, , c, d], cls) => {
    const [ux, uy] = down ? [0, Math.sign(d[1] - c[1]) || 1] : [Math.sign(d[0] - c[0]) || 1, 0], x = d[0] + dx - ux, y = d[1] + dy - uy, [px, py] = [uy, ux];
    return `<path class="${cls} tip" d="M${n(x - ux * 7 + px * 4.5)} ${n(y - uy * 7 + py * 4.5)}L${n(x)} ${n(y)}L${n(x - ux * 7 - px * 4.5)} ${n(y - uy * 7 - py * 4.5)}"/>`;
  };
  edges.forEach((e, k) => {
    const s = curves[k], stop = e.type === 'stop';
    out.push(`<path class="${stop ? 'bad' : 'line'}" d="${pathOf(s, dx, dy)}"/>`);
    if (e.type === 'flow' || e.type === 'two') out.push(tip(s.at(-1), 'line'));
    if (e.type === 'two') out.push(tip(turned(s).at(-1), 'line'));
    if (stop) { const [, , c, d] = s.at(-1), x = d[0] + dx - (down ? 0 : Math.sign(d[0] - c[0]) * 11), y = d[1] + dy - (down ? Math.sign(d[1] - c[1]) * 11 : 0); out.push(`<path class="bad tip" d="M${n(x - 5)} ${n(y - 5)}l10 10m0-10l-10 10"/>`); }
  });

  // ---- journeys: dots that travel from a start to an end, chosen so that every arrow gets used
  const from = new Map(boxes.map((b) => [b.id, []])), to = new Map(boxes.map((b) => [b.id, []])), fresh = new Set();
  edges.forEach((e, k) => { if (e.type !== 'plain') { from.get(e.from).push(k); to.get(e.to).push(k); fresh.add(k); } });
  const trips = [];
  while (fresh.size && trips.length < 14) {
    const seed = [...fresh][0], trip = [seed], seen = new Set([edges[seed].from, edges[seed].to]);
    for (let at = edges[seed].from; ;) { const k = to.get(at).filter((x) => edges[x].type !== 'stop' && !seen.has(edges[x].from)).sort((a, b) => fresh.has(b) - fresh.has(a))[0]; if (k === undefined) break; trip.unshift(k); at = edges[k].from; seen.add(at); }
    for (let at = seed; edges[at].type !== 'stop';) {
      const k = from.get(edges[at].to).filter((x) => !trip.includes(x) && (fresh.has(x) || !seen.has(edges[x].to))).sort((a, b) => (edges[a].type === 'stop') - (edges[b].type === 'stop') || fresh.has(b) - fresh.has(a))[0];
      if (k === undefined || trip.length > 40) break;
      trip.push(k); at = k; if (seen.has(edges[k].to)) break; seen.add(edges[k].to);
    }
    trip.forEach((k) => fresh.delete(k));
    trips.push({ d: trip.map((k, i) => pathOf(curves[k], dx, dy, i ? 'L' : 'M')).join(''), len: trip.reduce((s, k, i) => s + long(curves[k]) + (i ? 60 : 0), 0), stop: edges[trip.at(-1)].type === 'stop' });
  }
  edges.forEach((e, k) => { if (e.type === 'two' && trips.length < 24) trips.push({ d: pathOf(turned(curves[k]), dx, dy), len: long(curves[k]), stop: false }); });
  const cycle = Math.max(2.4, Math.max(0, ...trips.map((t) => t.len)) / speed + 0.6);
  trips.forEach((t, i) => {
    const part = Math.min(0.97, t.len / speed / cycle), many = t.stop ? 1 : Math.max(1, Math.min(5, Math.round(t.len / 150))), d = n(cycle);
    for (let k = 0; k < many; k++) {
      const begin = `-${(((k / many + i * 0.37) % 1) * cycle).toFixed(2)}s`;
      out.push(`<g class="go" opacity="0">${t.stop ? '<path class="badfill" d="M0-6L6 0 0 6-6 0z"/>' : '<circle class="dot" r="5"/>'}<animateMotion dur="${d}s" begin="${begin}" repeatCount="indefinite" calcMode="linear" keyPoints="0;1;1" keyTimes="0;${part.toFixed(3)};1" path="${t.d}"/><animate attributeName="opacity" dur="${d}s" begin="${begin}" repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;.01;${(part - 0.012).toFixed(3)};${part.toFixed(3)};1"/></g>`);
    }
  });

  edges.forEach((e, k) => {
    const l = place.lines[k].label;
    if (!l) return;
    const [x, y] = xy(l.u, l.v);
    out.push(`<rect class="bg" x="${n(x + dx - e.w / 2)}" y="${n(y + dy - e.h / 2)}" width="${n(e.w)}" height="${n(e.h)}" rx="4"/>`);
    e.l.forEach((t, i) => out.push(draw(defs, x + dx, y + dy - e.h / 2 + 14.5 + i * 16, t, 13, 'body', e.type === 'stop' ? 'badfill' : 'mut')));
  });
  for (const b of boxes) {
    const x = b.x + dx - b.w / 2, y = b.y + dy - b.h / 2, { w, h } = b, r = b.kind === 'person' ? Math.min(h / 2, 30) : 7;
    const cls = { main: 'bmain', gate: 'bgate', outside: 'box dash' }[b.kind] || 'box';
    if (b.kind === 'gate') out.push(`<path class="${cls}" d="M${n(x + 10)} ${n(y)}h${n(w - 20)}l10 10v${n(h - 20)}l-10 10h${n(20 - w)}l-10-10v${n(20 - h)}z"/>`);
    else if (b.kind === 'store') out.push(`<path class="${cls}" d="M${n(x)} ${n(y + 7)}v${n(h - 14)}c0 9 ${n(w)} 9 ${n(w)} 0v${n(14 - h)}c0-9 ${n(-w)}-9 ${n(-w)} 0c0 9 ${n(w)} 9 ${n(w)} 0"/>`);
    else out.push(`<rect class="${cls}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}"/>`);
    const tall = b.t.length * 20 + (b.d.length ? b.d.length * 17 + 4 : 0), ty = y + b.cap + (h - b.cap - tall) / 2, [ct, cd] = { main: ['onm', 'onm'], gate: ['ong', 'ong'] }[b.kind] || ['ink', 'mut'];
    b.t.forEach((l, i) => out.push(draw(defs, x + w / 2, ty + 15.5 + i * 20, l, 16, 'bold', ct)));
    b.d.forEach((l, i) => out.push(draw(defs, x + w / 2, ty + b.t.length * 20 + 16 + i * 17, l, 13, 'body', cd)));
  }
  if (!boxes.length) out.push(draw(defs, W / 2, H / 2 + 5, 'Type an arrow: A -> B', 16, 'body', 'mut'));

  // ---- words for people who can't see it, colours, and the source so it can be edited again
  const name = (id) => g.nodes.get(id).label, VERB = { flow: 'to', two: 'to and from', stop: 'is stopped before', plain: 'next to' };
  const alt = `${g.title ? `${g.title}. ` : ''}${edges.map((e) => `${name(e.from)} ${VERB[e.type]} ${name(e.to)}${e.label ? ` (${e.label})` : ''}`).join('; ') || boxes.map((b) => b.label).join(', ') || 'Empty diagram'}.`;
  const vars = (m) => THEMES[theme][m].split(' ').map((c, i) => `--${VARS[i]}:${c}`).join(';') + `;--bad:${STOP[m]}`;
  const css = `svg{${vars(mode === 'dark' ? 'dark' : 'light')}}${mode === 'auto' ? `@media(prefers-color-scheme:dark){svg{${vars('dark')}}}` : ''}`
    + '.bg{fill:var(--bg)}.ink{fill:var(--ink)}.mut{fill:var(--mut)}.onm{fill:var(--onm)}.ong{fill:var(--ong)}.dot{fill:var(--dot)}.badfill{fill:var(--bad)}.line,.bad{fill:none;stroke:var(--line);stroke-width:1.7}.bad{stroke:var(--bad);stroke-dasharray:5 4}.tip{stroke-width:2;stroke-dasharray:none;stroke-linecap:round;stroke-linejoin:round}.box{fill:var(--box);stroke:var(--edge);stroke-width:1.5}.dash{stroke:var(--line);stroke-dasharray:5 4}.bmain{fill:var(--main)}.bgate{fill:var(--gate)}@media(prefers-reduced-motion:reduce){.go{display:none}}';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t"><title id="t">${escape(alt)}</title><metadata>readme-in-motion ${escape(encodeURIComponent(wellFormed(String(source).slice(0, 10000))))}</metadata><style>${css}</style><defs>${[...defs].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('')}</defs><rect class="bg" width="${W}" height="${H}" rx="10"/>${out.join('')}</svg>\n`;
  return { svg, theme, down, notes: g.notes, width: W, height: H, alt, crossings: place.crossings };
}

const wellFormed = (s) => s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');

/** The text a picture was made from, or null. */
export function sourceOf(svg) {
  const m = String(svg).match(/<metadata>readme-in-motion ([^<]*)<\/metadata>/);
  try { return m && decodeURIComponent(m[1].replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c))); } catch { return null; }
}
