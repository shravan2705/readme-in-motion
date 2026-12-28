import { render, sourceOf, THEMES } from '../src/render.js';
import EXAMPLES from './examples.js';

const $ = (id) => document.getElementById(id), text = $('text'), picture = $('picture'), stage = $('stage');
const state = { view: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light', theme: '', down: undefined, last: null };
const store = { get: () => { try { return localStorage.getItem('readme-in-motion'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('readme-in-motion', v); } catch { /* private mode */ } } };

const pack = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (s) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))); } catch { return null; } };

function show() {
  store.set(text.value);
  state.last = render(text.value, { mode: state.view });
  const { svg, notes, width, height, alt } = state.last;
  picture.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; // as an image, exactly how GitHub shows it
  picture.width = width; picture.height = height; picture.alt = alt;
  stage.className = state.view;
  $('notes').replaceChildren(...notes.map((n) => Object.assign(document.createElement('li'), { textContent: n })));
  const { theme, down } = state.last;
  for (const b of $('themes').children) b.ariaPressed = String(b.dataset.v === theme);
  for (const b of $('view').children) b.ariaPressed = String(b.dataset.v === 'down' ? down : b.dataset.v === state.view);
  for (const b of $('examples').children) b.ariaPressed = String(EXAMPLES[b.textContent] === text.value);
}
const HEAD = /^(?:\s*(?:```.*|%%.*)?\n)*\s*(?:graph|flowchart)\b[ \t]*(\w*)/i; // comments may come first
const isMermaid = () => HEAD.test(text.value);
const isDown = () => (isMermaid() ? !/^(LR|RL)$/i.test(text.value.match(HEAD)[1]) : /^\s*direction\s*:\s*(down|tb|td|vertical)/im.test(text.value));
/** Settings live in the text, so a shared link or saved file always looks the same. */
function setting(key, value) {
  const line = new RegExp(`^[ \\t]*${key}[ \\t]*:.*(\\n|$)`, 'im'), rest = text.value.replace(line, '');
  const at = rest.match(/^\s*title\s*:.*\n/i)?.[0].length ?? 0;
  text.value = value ? `${rest.slice(0, at)}${key}: ${value}\n${rest.slice(at)}` : rest;
  show();
}
const button = (label, v, onclick) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick }); b.dataset.v = v; return b; };

for (const name of Object.keys(EXAMPLES)) $('examples').append(button(name, name, () => { text.value = EXAMPLES[name]; show(); }));
for (const name of Object.keys(THEMES)) {
  $('themes').append(button(name, name, () => {
    if (isMermaid()) { text.value = text.value.replace(/^\s*%%\s*theme\s*:.*\n?/im, ''); text.value = name === 'lagoon' ? text.value : `%% theme: ${name}\n${text.value}`; show(); } else setting('theme', name === 'lagoon' ? '' : name);
  }));
}
$('view').append(button('On light', 'light', () => { state.view = 'light'; show(); }), button('On dark', 'dark', () => { state.view = 'dark'; show(); }),
  button('Top to bottom', 'down', () => {
    if (isMermaid()) { const d = isDown(); text.value = text.value.replace(/^([ \t]*(?:graph|flowchart))\b[ \t]*(TB|TD|BT|LR|RL)?/im, `$1 ${d ? 'LR' : 'TD'}`); show(); } else setting('direction', isDown() ? '' : 'down');
  }));

const say = (b, words) => { const old = b.dataset.old ||= b.textContent; b.textContent = words; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = old; }, 1800); };
async function copy(b, words) {
  try { await navigator.clipboard.writeText(words); say(b, 'Copied'); } catch { say(b, 'Copying was blocked'); }
}
$('download').onclick = () => {
  const { svg } = render(text.value), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  Object.assign(document.createElement('a'), { href: url, download: 'diagram.svg' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
$('line').onclick = (e) => copy(e.currentTarget, `![${state.last.alt.replace(/[\[\]\\]/g, '\\$&')}](docs/diagram.svg)`);
$('link').onclick = (e) => { const url = `${location.href.split('#')[0]}#${pack(text.value)}`; copy(e.currentTarget, url); };
async function open(file) {
  if (!file || file.size > 2e6) return;
  const s = await file.text(), found = /<svg[\s>]/i.test(s) ? sourceOf(s) : s;
  if (found == null) { $('notes').replaceChildren(Object.assign(document.createElement('li'), { textContent: 'That SVG wasn\'t made here, so there is no text to open.' })); return; }
  text.value = found.slice(0, 10000); show();
}
$('open').onchange = (e) => { open(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); open(e.dataTransfer.files[0]); } });
text.addEventListener('input', show);

const CHEATS = [['A -> B', 'Dots travel from A to B'], ['A -> B -> C', 'A chain'], ['A <-> B', 'Both ways'], ['A -x B', 'Stopped before B'], ['A -- B', 'A line with no motion'], ['A -> B: label', 'Words on the arrow'],
  ['A -> B + C', 'Two targets'], ['A: some words', 'A second line inside the box'], ['A (main)', 'Kinds: main, gate, store, person, outside'], ['title: My system', 'A heading'], ['direction: down', 'Top to bottom'], ['speed: slow', 'Or normal, or fast']];
$('cheats').append(...CHEATS.map(([code, what]) => {
  const d = document.createElement('div'), t = document.createElement('dt'), w = document.createElement('dd');
  t.append(Object.assign(document.createElement('code'), { textContent: code })); w.textContent = what; d.append(t, w); return d;
}));

const load = () => { const shared = location.hash.length > 1 && unpack(location.hash.slice(1)); if (shared) text.value = shared.slice(0, 10000); return Boolean(shared); };
if (!load()) text.value = store.get() || EXAMPLES['AI agent'];
addEventListener('hashchange', () => { if (load()) show(); });
show();
