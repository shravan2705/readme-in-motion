// Turns text into { title, down, theme, speed, nodes, edges, notes }. Two languages: our own arrows, and Mermaid flowcharts.
export const KINDS = ['main', 'gate', 'store', 'person', 'outside'];
export const LIMITS = { nodes: 60, edges: 120, chars: 10000 };

class Graph {
  constructor() { Object.assign(this, { title: '', down: false, theme: '', speed: '', nodes: new Map(), edges: [], notes: [] }); }
  node(id, props = {}) {
    if (!this.nodes.has(id)) this.nodes.set(id, { id, label: id, text: '', kind: '' });
    return Object.assign(this.nodes.get(id), props);
  }
  edge(from, to, type, label = '') {
    this.node(from); this.node(to);
    if (from === to) return this.note(`"${this.nodes.get(from).label}" points to itself. That arrow isn't drawn.`);
    this.edges.push({ from, to, type, label: label.trim() });
  }
  note(text) { if (!this.notes.includes(text)) this.notes.push(text); }
}

export function parse(source) {
  const text = String(source).slice(0, LIMITS.chars), g = new Graph();
  if (String(source).length > LIMITS.chars) g.note(`Only the first ${LIMITS.chars} characters are used.`);
  const lines = text.split(/\r?\n/).map((l, i) => ({ n: i + 1, l: l.trim() }));
  const first = lines.find(({ l }) => l && !l.startsWith('%%') && !l.startsWith('```'));
  (first && /^(graph|flowchart)\b/i.test(first.l) ? mermaid : arrows)(g, lines);
  if (g.nodes.size > LIMITS.nodes || g.edges.length > LIMITS.edges) {
    g.note(`That's a big diagram. Only the first ${LIMITS.nodes} boxes and ${LIMITS.edges} arrows are drawn.`);
    const keep = new Set([...g.nodes.keys()].slice(0, LIMITS.nodes));
    for (const id of g.nodes.keys()) if (!keep.has(id)) g.nodes.delete(id);
    g.edges = g.edges.filter((e) => keep.has(e.from) && keep.has(e.to)).slice(0, LIMITS.edges);
  }
  return g;
}

// ---- our own arrows
const ARROW = /\s*(<->|-->|->|→|-x|--)(?=\s|$)\s*/;
const TYPE = { '->': 'flow', '→': 'flow', '-->': 'flow', '<->': 'two', '-x': 'stop', '--': 'plain' };

function arrows(g, lines) {
  const name = (s) => {
    const m = s.trim().match(/^(.*?)\s*\((\w+)\)$/);
    if (m && m[1] && KINDS.includes(m[2].toLowerCase())) { g.node(m[1], { kind: m[2].toLowerCase() }); return m[1]; }
    if (s.trim()) g.node(s.trim());
    return s.trim();
  };
  for (const { n, l } of lines) {
    if (!l || l.startsWith('#') || l.startsWith('//')) continue;
    const setting = l.match(/^(title|direction|theme|speed)\s*:\s*(.+)$/i);
    if (setting) {
      const key = setting[1].toLowerCase(), v = setting[2].trim();
      if (key === 'direction') g.down = /^(down|tb|td|vertical)/i.test(v); else g[key] = key === 'title' ? v : v.toLowerCase();
      continue;
    }
    const parts = l.split(ARROW);
    if (parts.length > 1) {
      // A label belongs to the last arrow on the line: "A -> B: label".
      const last = parts.at(-1), cut = last.indexOf(': '), label = cut > 0 ? last.slice(cut + 2) : '';
      if (cut > 0) parts[parts.length - 1] = last.slice(0, cut);
      const names = parts.filter((_, i) => i % 2 === 0).map((p) => p.split(/\s+\+\s+/).map(name));
      if (names.some((x) => x.some((y) => !y))) { g.note(`Line ${n}: an arrow needs a name on both sides.`); continue; }
      for (let i = 1; i < names.length; i++) for (const a of names[i - 1]) for (const b of names[i]) g.edge(a, b, TYPE[parts[i * 2 - 1]], i === names.length - 1 ? label : '');
      continue;
    }
    const cut = l.indexOf(':');
    if (cut > 0) g.node(name(l.slice(0, cut)), { text: l.slice(cut + 1).trim() }); else name(l);
  }
}

// ---- Mermaid flowcharts: boxes, arrows and labels. Styling and groups are skipped.
const SHAPES = [['([', '])', 'person'], ['[(', ')]', 'store'], ['((', '))', 'person'], ['[[', ']]', ''], ['{{', '}}', 'gate'], ['[/', '/]', ''], ['[', ']', ''], ['(', ')', ''], ['{', '}', 'gate'], ['>', ']', '']];
const clean = (s) => s.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&amp;|#amp;/g, '&').replace(/&quot;|#quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

function mermaid(g, lines) {
  for (const { n, l } of lines) {
    let rest = l.replace(/;\s*$/, '');
    const head = rest.match(/^(?:graph|flowchart)\b\s*(TB|TD|BT|LR|RL)?\s*;?/i);
    if (head) { g.down = /^(TB|TD|BT)$/i.test(head[1] || 'TB'); rest = rest.slice(head[0].length).trim(); }
    const theme = rest.match(/^%%\s*(theme|title|speed)\s*:\s*(.+)$/i); // our own settings, which Mermaid sees as a comment
    if (theme) { g[theme[1].toLowerCase()] = /title/i.test(theme[1]) ? theme[2].trim() : theme[2].trim().toLowerCase(); continue; }
    if (!rest || rest.startsWith('%%') || rest.startsWith('```')) continue;
    if (/^(subgraph|end|direction)\b/.test(rest)) { g.note('Mermaid groups (subgraph) are drawn without their frame.'); continue; }
    if (/^(style|classDef|class|linkStyle|click|accTitle|accDescr)\b/.test(rest)) { g.note('Mermaid styles are skipped.'); continue; }
    for (const part of rest.split(/;\s*/)) if (part && !statement(g, part)) g.note(`Line ${n}: I couldn't read "${part.slice(0, 40)}".`);
  }
}

function statement(g, s) {
  let i = 0;
  const skip = () => { while (s[i] === ' ' || s[i] === '\t') i++; };
  const one = () => {
    skip();
    const id = s.slice(i).match(/^[\p{L}\p{N}_](?:[\p{L}\p{N}_.]|-(?![-.>x]))*/u)?.[0];
    if (!id) return null;
    i += id.length;
    for (const [open, close, kind] of SHAPES) {
      if (!s.startsWith(open, i)) continue;
      const quoted = s[i + open.length] === '"' ? s.indexOf('"', i + open.length + 1) : -1, end = s.indexOf(close, quoted > 0 ? quoted : i + open.length);
      if (end < 0) return null;
      g.node(id, { label: clean(s.slice(i + open.length, end)) || id, kind }); i = end + close.length;
      break;
    }
    if (s.startsWith(':::', i)) i += s.slice(i).match(/^:::[\w-]*/)[0].length;
    g.node(id);
    return id;
  };
  const group = () => {
    const ids = [];
    for (;;) { const id = one(); if (!id) return null; ids.push(id); skip(); if (s[i] !== '&') return ids; i++; }
  };
  let from = group();
  if (!from) return false;
  for (skip(); i < s.length; skip()) {
    const rest = s.slice(i);
    const m = rest.match(/^(<)?(?:--+|==+|-\.+-?)([>xo])?(?:\|([^|]*)\|)?(?=[\s\p{L}\p{N}_"]|$)/u), full = rest.match(/^(<)?(?:--|==|-\.)\s+(.+?)\s+(?:--+|==+|\.+-)([>xo])?/);
    const spaced = full && !(m && (m[2] || m[3] !== undefined));
    const hit = spaced ? full : m;
    if (!hit) return false;
    i += hit[0].length;
    const tip = spaced ? hit[3] : hit[2], label = clean((spaced ? hit[2] : hit[3]) || '');
    const to = group();
    if (!to) return false;
    for (const a of from) for (const b of to) g.edge(a, b, hit[1] ? 'two' : tip === 'x' ? 'stop' : tip ? 'flow' : 'plain', label);
    from = to;
  }
  return true;
}
