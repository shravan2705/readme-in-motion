// Text as letter shapes. GitHub blocks web fonts inside images, so this is how a diagram looks the same everywhere.
import FACES from './glyphs.js';

export const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
const known = (s, face) => [...s].every((c) => FACES[face].glyphs[c]);
const guess = (c) => (/[\u1100-\u11FF\u2E80-\uFFEF]|[\u{1F000}-\u{3FFFF}]/u.test(c) ? 1000 : /\p{M}|\u200D|\uFE0F/u.test(c) ? 0 : 580);

export function width(s, size, face) {
  const f = FACES[face], cs = [...s];
  return cs.reduce((x, c, i) => x + (f.glyphs[c]?.[0] ?? guess(c)) + (f.kern[c + cs[i + 1]] || 0), 0) * size / 1000;
}

export function wrap(s, size, max, face, most = 4) {
  const lines = [];
  let cur = '';
  const words = s.split(/(?<=[\s/_-])|(?<=[\u3000-\u9FFF\uAC00-\uD7AF])/u).flatMap((w) => {
    if (width(w.trimEnd(), size, face) <= max) return [w];
    const bits = ['']; // a word that is too long on its own
    for (const c of w) width(bits.at(-1) + c, size, face) > max ? bits.push(c) : (bits[bits.length - 1] += c);
    return bits;
  });
  for (const w of words) if (cur && width((cur + w).trimEnd(), size, face) > max) { lines.push(cur.trimEnd()); cur = w; } else cur += w;
  if (cur.trim()) lines.push(cur.trimEnd());
  if (lines.length > most) { lines.length = most; lines[most - 1] = `${lines[most - 1].slice(0, -1).trimEnd()}…`; }
  return lines;
}

/** Draws one line of text. `defs` collects every letter once. Letters we have no shape for use the reader's own font. */
export function draw(defs, x, y, s, size, face, cls, anchor = 'middle') {
  const w = width(s, size, face), left = anchor === 'middle' ? x - w / 2 : x, f = FACES[face], n = (v) => +v.toFixed(1);
  if (!known(s, face)) return `<text x="${n(left + w / 2)}" y="${n(y)}" class="${cls}" font-size="${size}" font-weight="${face === 'bold' ? 650 : 400}" text-anchor="middle" font-family="system-ui,sans-serif">${escape(s)}</text>`;
  let at = 0, out = '';
  const cs = [...s];
  cs.forEach((c, i) => {
    const [adv, d] = f.glyphs[c], id = `${face === 'bold' ? 'b' : 't'}${c.codePointAt(0).toString(36)}`;
    if (d) { defs.set(id, d); out += `<use href="#${id}" x="${Math.round(at)}"/>`; }
    at += adv + (f.kern[c + cs[i + 1]] || 0);
  });
  return `<g class="${cls}" transform="translate(${n(left)} ${n(y)})scale(${size / 1000} ${-size / 1000})">${out}</g>`;
}
