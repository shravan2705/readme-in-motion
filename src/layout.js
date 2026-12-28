// Places boxes in layers (Sugiyama style): break loops, rank, order, position. `u` runs along the arrows, `v` across them.
// Boxes come in as { id, su, sv } (sizes). Edges as { from, to, su, sv }: the size of the label, or 0.

export function layout(boxes, edges, gapU = 40, gapV = 26) {
  const ids = boxes.map((b) => b.id), box = new Map(boxes.map((b) => [b.id, b]));

  // 1. Turn arrows that close a loop around, so that everything runs one way.
  const out = new Map(ids.map((i) => [i, []])), state = new Map(), back = new Set(), into = new Map(ids.map((i) => [i, 0]));
  edges.forEach((e, k) => { out.get(e.from).push(k); into.set(e.to, into.get(e.to) + 1); });
  const visit = (id) => {
    state.set(id, 1);
    for (const k of out.get(id)) { const s = state.get(edges[k].to); if (s === 1) back.add(k); else if (!s) visit(edges[k].to); }
    state.set(id, 2);
  };
  for (const id of [...ids.filter((i) => !into.get(i)), ...ids]) if (!state.get(id)) visit(id);
  const way = edges.map((e, k) => (back.has(k) ? { a: e.to, b: e.from } : { a: e.from, b: e.to }));

  // 2. Rank: the longest way from a start. An edge with a label takes an extra layer, where the label goes.
  const rank = new Map(ids.map((i) => [i, 0])), need = (k) => (edges[k].su ? 2 : 1);
  for (let moved = true, i = 0; moved && i <= ids.length; i++) {
    moved = false;
    way.forEach(({ a, b }, k) => { if (rank.get(b) < rank.get(a) + need(k)) { rank.set(b, rank.get(a) + need(k)); moved = true; } });
  }
  for (const id of ids) { // starts move next to what they point to
    const mine = way.map((w, k) => [w, k]).filter(([w]) => w.a === id || w.b === id);
    if (mine.length && mine.every(([w]) => w.a === id)) rank.set(id, Math.min(...mine.map(([w, k]) => rank.get(w.b) - need(k))));
  }
  const used = [...new Set(rank.values())].sort((a, b) => a - b), low = used[0] || 0;

  // 3. Long edges get a point in every layer they cross.
  const layers = [], put = (r, item) => { (layers[r - low] ||= []).push(item); return item; };
  const items = new Map(ids.map((id) => [id, put(rank.get(id), { id, su: box.get(id).su, sv: box.get(id).sv, up: [], dn: [] })]));
  const chains = way.map(({ a, b }, k) => {
    const from = rank.get(a), to = rank.get(b), at = Math.floor((from + to) / 2), chain = [items.get(a)];
    for (let r = from + 1; r < to; r++) chain.push(put(r, { edge: k, label: r === at && edges[k].su > 0, su: r === at ? edges[k].su : 0, sv: r === at && edges[k].su ? edges[k].sv : 6, up: [], dn: [] }));
    chain.push(items.get(b));
    for (let i = 1; i < chain.length; i++) { chain[i - 1].dn.push(chain[i]); chain[i].up.push(chain[i - 1]); }
    return chain;
  });
  for (let i = 0; i < layers.length; i++) layers[i] ||= [];

  // 4. Order: sort by the neighbours' average place, and keep the version with the fewest crossings.
  const number = () => layers.forEach((l) => l.forEach((x, i) => { x.i = i; }));
  const crossings = () => {
    let n = 0;
    for (const l of layers) {
      const seen = [];
      for (const x of l) { const t = x.dn.map((y) => y.i).sort((a, b) => a - b); for (const v of t) for (const s of seen) if (s > v) n++; seen.push(...t); }
    }
    return n;
  };
  const mean = (list, key, or) => (list.length ? list.reduce((s, x) => s + x[key], 0) / list.length : or);
  number();
  let best = layers.map((l) => [...l]), fewest = crossings();
  for (let round = 0; round < 24 && fewest; round++) {
    const down = round % 2 === 0;
    for (const l of down ? layers : [...layers].reverse()) {
      const key = new Map(l.map((x) => [x, mean(down ? x.up : x.dn, 'i', x.i)]));
      l.sort((a, b) => key.get(a) - key.get(b) || a.i - b.i); l.forEach((x, i) => { x.i = i; });
    }
    const n = crossings();
    if (n < fewest) { fewest = n; best = layers.map((l) => [...l]); }
  }
  best.forEach((l, i) => { layers[i] = l; }); number();

  // Where each arrow leaves and enters its box, next to the other arrows on that side.
  const off = chains.map(() => ({ dn: 0, up: 0 }));
  for (const x of items.values()) for (const side of ['dn', 'up']) {
    const mine = chains.map((c, k) => [side === 'dn' ? c[0] : c.at(-1), side === 'dn' ? c[1] : c.at(-2), k]).filter(([y]) => y === x).sort((a, b) => a[1].i - b[1].i || a[2] - b[2]);
    const step = Math.min(18, (x.sv - 14) / mine.length);
    mine.forEach(([, , k], i) => { off[k][side] = (i - (mine.length - 1) / 2) * step; });
  }
  const links = new Map(layers.flat().map((x) => [x, { up: [], dn: [] }]));
  chains.forEach((c, k) => c.slice(1).forEach((b, i) => {
    const a = c[i], shift = (a.id ? off[k].dn : 0) - (b.id ? off[k].up : 0), w = a.dn.length === 1 && b.up.length === 1 ? 30 : 1; // a lone arrow should be straight
    links.get(a).dn.push({ y: b, shift: -shift, w }); links.get(b).up.push({ y: a, shift, w });
  }));

  // 5. Position across: as close as possible to the neighbours without touching (pool adjacent violators).
  const sep = (a, b) => (a.sv + b.sv) / 2 + (a.id && b.id ? gapV : gapV * 0.7);
  for (const l of layers) { let v = 0; l.forEach((x, i) => { v += i ? sep(l[i - 1], x) : 0; x.v = v; }); l.forEach((x) => { x.v -= v / 2; }); }
  const settle = (l, wish) => {
    const gap = [0], blocks = [];
    for (let i = 1; i < l.length; i++) gap[i] = gap[i - 1] + sep(l[i - 1], l[i]);
    l.forEach((x, i) => {
      const w = x.id ? 1 : 3;
      blocks.push({ s: (wish(x) - gap[i]) * w, w, n: 1 });
      while (blocks.length > 1 && blocks.at(-2).s / blocks.at(-2).w > blocks.at(-1).s / blocks.at(-1).w) { const b = blocks.pop(), a = blocks.at(-1); a.s += b.s; a.w += b.w; a.n += b.n; }
    });
    let i = 0;
    for (const b of blocks) for (let k = 0; k < b.n; k++, i++) l[i].v = b.s / b.w + gap[i];
  };
  for (let round = 0; round < 70; round++) {
    const last = round > 35;
    for (const l of round % 2 ? [...layers].reverse() : layers) settle(l, (x) => {
      const near = last ? [...links.get(x).up, ...links.get(x).dn] : links.get(x)[round % 2 ? 'dn' : 'up'], w = near.reduce((s, t) => s + t.w, 0);
      return w ? near.reduce((s, t) => s + t.w * (t.y.v + t.shift), 0) / w : x.v;
    });
  }

  // 6. Position along, and the points each arrow goes through.
  let u = 0;
  for (const l of layers) { const s = Math.max(0, ...l.map((x) => x.su)); l.forEach((x) => { x.u = u + s / 2; }); u += s + (s ? gapU : gapU / 2); }
  const lines = chains.map((c, k) => {
    const pts = [];
    c.forEach((x, i) => {
      if (i === 0) pts.push([x.u + x.su / 2, x.v + off[k].dn]);
      else if (i === c.length - 1) pts.push([x.u - x.su / 2, x.v + off[k].up]);
      else pts.push([x.u - x.su / 2, x.v], [x.u + x.su / 2, x.v]);
    });
    if (back.has(k)) pts.reverse();
    const label = c.find((x) => x.label);
    return { pts, label: label && { u: label.u, v: label.v } };
  });
  return { boxes: new Map(ids.map((id) => [id, { u: items.get(id).u, v: items.get(id).v }])), lines, crossings: fewest };
}
