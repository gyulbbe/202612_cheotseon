// 조판: 문장을 포스터처럼 놓는다. 줄마다 잉크가 폭에 꽉 차게 키우고, 화면 높이를 넘으면 큰 줄부터 줄인다.

import { layout, isHangul } from './hangul.js';
import { outline } from './ink.js';

// ── 한글이 아닌 글자(문장부호·숫자)도 같은 굵기의 획으로 그린다
const arc = (cx, cy, rx, ry, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const ring = (cx, cy, rx, ry) => ({ path: arc(cx, cy, rx, ry, -90, 262, 40), closed: true });
const p = (...pts) => ({ path: pts });
const dot = (x, y) => p([x - 0.6, y], [x + 0.6, y]);
const SIGNS = {
  '?': [64, { a: { path: [...arc(32, 31, 20, 20, 188, 392), [38, 54], [33, 60], [32, 68]] }, b: dot(32, 88) }],
  '!': [34, { a: p([17, 10], [17, 64]), b: dot(17, 88) }],
  ',': [28, { a: p([15, 85], [15, 89], [9, 98]) }],
  '.': [28, { a: dot(13, 88) }],
  '…': [92, { a: dot(16, 86), b: dot(44, 86), c: dot(72, 86) }],
  '·': [34, { a: dot(17, 50) }],
  ':': [30, { a: dot(15, 36), b: dot(15, 76) }],
  '-': [54, { a: p([10, 50], [44, 50]) }],
  '~': [74, { a: { path: Array.from({ length: 25 }, (_, i) => [10 + i * 2.2, 50 - Math.sin(i / 24 * Math.PI * 2) * 8]) } }],
  '‘': [22, { a: p([14, 8], [8, 22]) }], '’': [22, { a: p([14, 8], [8, 22]) }],
  '“': [38, { a: p([14, 8], [8, 22]), b: p([31, 8], [25, 22]) }], '”': [38, { a: p([14, 8], [8, 22]), b: p([31, 8], [25, 22]) }],
  '0': [62, { a: ring(31, 50, 20, 39) }],
  '1': [44, { a: p([10, 26], [27, 11], [27, 90]) }],
  '2': [62, { a: { path: [...arc(31, 32, 20, 21, 190, 390), [10, 90], [54, 90]] } }],
  '3': [62, { a: { path: [...arc(29, 30, 19, 19, 205, 450), [22, 49]] }, b: { path: arc(29, 69, 21, 20.5, 268, 512) } }],
  '4': [66, { a: p([42, 11], [9, 66], [60, 66]), b: p([43, 42], [43, 92]) }],
  '5': [62, { a: { path: [[50, 11], [18, 11], [15, 47], ...arc(29, 65, 22, 24, 232, 505)] } }],
  '6': [62, { a: { path: [[44, 10], [24, 32], [12, 58]] }, b: ring(32, 66, 20.5, 23.5) }],
  '7': [58, { a: p([9, 11], [50, 11], [23, 91]) }],
  '8': [62, { a: ring(31, 30, 17.5, 19), b: ring(31, 69, 21, 21) }],
  '9': [62, { a: ring(30, 34, 20.5, 23.5), b: { path: [[50.5, 40], [39, 68], [19, 91]] } }],
};
const SIGN_WEIGHT = 10;
const SPACE = 30, TRACK = -4; // 띄어쓰기 폭과 자간

let probe;
function fallbackAdvance(ch) { // 정의하지 않은 글자(라틴 문자 등)는 글꼴로 그린다
  probe ??= document.createElement('canvas').getContext('2d');
  probe.font = '700 88px HanHoek, sans-serif';
  return probe.measureText(ch).width + 6;
}

const cache = new Map();
/** 글자 하나: { adv, strokes, weight, box:[좌,상,우,하] } */
export function glyph(ch, variants) {
  const key = ch + (variants ? JSON.stringify(variants) : '');
  if (cache.has(key)) return cache.get(key);
  let g;
  if (isHangul(ch)) { const l = layout(ch, variants); g = { adv: 100 + TRACK, strokes: l.strokes, weight: l.weight }; }
  else if (SIGNS[ch]) g = { adv: SIGNS[ch][0], strokes: SIGNS[ch][1], weight: SIGN_WEIGHT };
  else { const adv = fallbackAdvance(ch); g = { adv, strokes: {}, weight: SIGN_WEIGHT, text: ch, box: [3, 14, adv - 3, 88] }; }
  if (!g.box) {
    let [l, t, r, b] = [1e9, 1e9, -1e9, -1e9];
    for (const s of Object.values(g.strokes)) for (const [x, y] of s.path) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    const h = g.weight / 2;
    g.box = [l - h, t - h, r + h, b + h];
  }
  cache.set(key, g);
  return g;
}

/**
 * texts: 같은 자리에서 바뀌어 갈 문장들(줄바꿈은 '|', 길이가 모두 같다).
 * 어느 문장으로 바뀌어도 자리가 움직이지 않도록 공통의 칸을 돌려준다.
 */
export function typeset(texts, W, H, { max = Infinity, gap = 0.05, align = 'left' } = {}) {
  const list = [].concat(texts), chars = list.map((t) => [...t]);
  const rows = [];
  let row = null, x = 0;
  const open = () => { row = { cells: [], l: 1e9, r: -1e9, t: 1e9, b: -1e9 }; rows.push(row); x = 0; };
  open();
  chars[0].forEach((c, index) => {
    if (c === '|') return open();
    if (c === ' ') { x += SPACE; return; }
    const gs = chars.map((t) => glyph(t[index]));
    const adv = Math.max(...gs.map((g) => g.adv));
    row.cells.push({ index, x });
    for (const g of gs) {
      row.l = Math.min(row.l, x + g.box[0]); row.r = Math.max(row.r, x + g.box[2]);
      row.t = Math.min(row.t, g.box[1]); row.b = Math.max(row.b, g.box[3]);
    }
    x += adv;
  });
  const lines = rows.filter((r) => r.cells.length);
  const fit = lines.map((r) => (100 * W) / (r.r - r.l));
  const lead = gap * Math.min(W, H);
  const total = (cap) => lines.reduce((s, r, i) => s + ((r.b - r.t) / 100) * Math.min(fit[i], cap), 0) + lead * (lines.length - 1);
  let cap = Math.min(max, Math.max(...fit));
  if (total(cap) > H) { let lo = 1, hi = cap; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (total(m) > H) hi = m; else lo = m; } cap = lo; }
  const cells = [];
  let y = 0, width = 0;
  lines.forEach((r, i) => {
    const size = Math.min(fit[i], cap), k = size / 100;
    r.w = (r.r - r.l) * k; width = Math.max(width, r.w);
    for (const c of r.cells) cells.push({ index: c.index, x: (c.x - r.l) * k, y: y - r.t * k, size, line: i });
    y += (r.b - r.t) * k + lead;
  });
  if (align === 'center') for (const c of cells) c.x += (width - lines[c.line].w) / 2;
  return { cells, width, height: y - lead };
}

/** 획 이름 → 외곽선 문자열 */
export const outlines = (g) => Object.fromEntries(Object.entries(g.strokes).map(([k, s]) => [k, outline(s, g.weight)]));

/** 문장을 담은 SVG 문자열. marks: { 글자 위치: [빨간 획 이름] } — 목록·작은 포스터처럼 움직이지 않는 곳에 쓴다. */
export function textSVG(text, { width = 320, height = 1e4, marks = {}, cls = '', label, max, align, variants = {}, gap } = {}) {
  const t = typeset(text, width, height, { max, align, gap }), ch = [...text];
  const body = t.cells.map((c) => {
    const g = glyph(ch[c.index], variants[c.index]), red = marks[c.index] || [];
    const inner = g.text
      ? `<text x="3" y="82" font-size="88" font-weight="700" fill="currentColor">${esc(g.text)}</text>`
      : Object.entries(outlines(g)).sort(([a], [b]) => red.includes(a) - red.includes(b)).map(([k, d]) => `<path d="${d}"${red.includes(k) ? ' class="hot"' : ''}/>`).join('');
    return `<g transform="translate(${r1(c.x)} ${r1(c.y)}) scale(${(c.size / 100).toFixed(4)})">${inner}</g>`;
  }).join('');
  const name = label ?? text.replace(/\|/g, ' ');
  return `<svg class="ink ${cls}" viewBox="0 0 ${r1(t.width)} ${r1(t.height)}" ${name ? `role="img" aria-label="${esc(name)}"` : 'aria-hidden="true"'}>${body}</svg>`;
}

const r1 = (n) => Math.round(n * 10) / 10;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
