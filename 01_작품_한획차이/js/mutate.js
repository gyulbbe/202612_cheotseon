// 가획(加劃) 규칙: 어떤 글자에 획을 '정확히 하나' 더하면 어떤 글자가 되는가.
// 손으로 실제 한 번에 그을 수 있는 획만 센다. (ㅁ→ㅂ, ㅇ→ㅎ처럼 한 획으로 그릴 수 없는 변화는 넣지 않는다)

import { decompose, compose, layout, isHangul, JONG } from './hangul.js';

// 자음: [결과, 더한 획 이름, 원래 획이 옮겨 가는 이름, 손으로 긋는 자리(초성/종성 상자 비율 좌표) 후보들, 모양 변형]
const L = (...p) => p;
const CONS = {
  'ㄱ': [
    { to: 'ㅋ', add: 'm', at: [L([0, .47], [1, .47]), L([0.1, .6], [0.85, .6])] },
    { to: 'ㅁ', add: 'n', at: [L([0, 0], [0, 1], [1, 1])], variant: 'gn' },
    { to: 'ㄲ', add: 'a.g', map: { g: 'b.g' }, at: [L([-.55, 0], [-.1, 0], [-.2, 1]), L([-.3, .1], [.25, .1], [.15, 1]), L([0, .3], [.5, .3], [.4, 1])] },
    { to: 'ㄲ', add: 'b.g', map: { g: 'a.g' }, at: [L([1.1, 0], [1.6, 0], [1.5, 1]), L([.9, .1], [1.4, .1], [1.3, 1])] },
  ],
  'ㄴ': [
    { to: 'ㄷ', add: 't', at: [L([0, 0], [1, 0]), L([0, -.08], [.85, -.08])] },
    { to: 'ㅁ', add: 'g', at: [L([0, 0], [1, 0], [1, 1])], variant: 'gn' },
  ],
  'ㄷ': [
    { to: 'ㅌ', add: 'm', at: [L([0, .5], [1, .5])] },
    { to: 'ㅁ', add: 'r', at: [L([1, 0], [1, 1])], variant: 'tnr' },
    { to: 'ㄹ', add: 'g', map: { t: 'm' }, at: [L([0, -.5], [1, -.5], [1, 0]), L([0, -.3], [1, -.3], [1, .05])] },
  ],
  'ㅅ': [{ to: 'ㅈ', add: 't', at: [L([.02, .02], [.98, .02]), L([.05, -.12], [.95, -.12])] }],
  // ㅊ의 꼭지: 가로로 긋는 사람, 세로로 콕 찍는 사람, 비스듬히 긋는 사람이 모두 있다
  'ㅈ': [{ to: 'ㅊ', add: 'k', tap: true, at: ([x0, y0, x1], w, part) => {
    const c = (x0 + x1) / 2, a = Math.max(9, (x1 - x0) * .26), y = y0 - (part === 'jong' ? 8.4 : w + 4.6);
    return [[[c - a, y], [c + a, y]], [[c, y0 - 18], [c, y0 - 2]], [[c - a * .7, y - 4], [c + a * .7, y + 4]]];
  } }],
};
const JONG_ONLY = {
  'ㄹ': [{ to: 'ㄺ', add: 'b.g', map: { g: 'a.g', m: 'a.m', n: 'a.n' }, at: [L([1.15, 0], [1.75, 0], [1.75, 1]), L([.95, 0], [1.5, 0], [1.5, 1])] }],
};

// 받침이 없는 글자 아래에 ㄱ·ㄴ·ㅇ(모두 한 획)을 놓는다
const NEW_JONG = [
  { to: 'ㄱ', add: 'g', shape: (x, y, w, h) => [[x - w, y - h], [x + w, y - h], [x + w, y + h]] },
  { to: 'ㄴ', add: 'n', shape: (x, y, w, h) => [[x - w, y - h], [x - w, y + h], [x + w, y + h]] },
  { to: 'ㅇ', add: 'o', closed: true, shape: (x, y, w, h) => { const r = Math.max(w * .55, h), o = []; for (let i = 0; i < 40; i++) { const a = -Math.PI / 2 - i / 40 * Math.PI * 2; o.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } return o; } },
];

const X = (s) => s.path[0][0];
const span = (s) => [s.path[0][1], s.path[1][1]];

// 모음: S는 현재 글자의 획, 돌려주는 at은 절대 좌표 경로 후보
const VOWEL = {
  'ㅣ': (S, box) => {
    const s = S['jung.s'], x = X(s), [t, b] = span(s), m = t + (b - t) * .47;
    return [
      { to: 'ㅏ', add: 'a', tap: true, at: [[[x, m], [x + 19, m]]] },
      { to: 'ㅓ', add: 'e', tap: true, at: [[[x - 20, m], [x, m]]] },
      { to: 'ㅢ', add: 'h', at: [[[box[0] - 6, box[3] + 15], [x - 11, box[3] + 15]], [[box[0], box[3] + 9], [x - 14, box[3] + 9]]] },
    ];
  },
  'ㅏ': (S) => ticksR(S, 'ㅑ').concat(stemAfter(S, 'jung.a', 'ㅐ')),
  'ㅑ': (S) => stemAfter(S, 'jung.a', 'ㅒ'),
  'ㅐ': (S) => ticksR(S, 'ㅒ'),
  'ㅓ': (S) => ticksL(S, 'ㅕ').concat(stemRight(S, 'ㅔ')),
  'ㅕ': (S) => stemRight(S, 'ㅖ'),
  'ㅔ': (S) => ticksL(S, 'ㅖ'),
  'ㅡ': (S) => tickUp(S, 'ㅗ').concat(tickDown(S, 'ㅜ'), stemSide(S, 'ㅢ')),
  'ㅗ': (S) => twin(S, 'o', 'ㅛ').concat(stemSide(S, 'ㅚ')),
  'ㅜ': (S) => twin(S, 'u', 'ㅠ').concat(stemSide(S, 'ㅟ')),
  'ㅢ': (S) => tickUp(S, 'ㅚ').concat(tickDown(S, 'ㅟ')),
  'ㅚ': (S) => { const x = X(S['jung.s']), [t, b] = span(S['jung.s']); return [{ to: 'ㅘ', add: 'a', tap: true, at: [.42, .55].map((k) => [[x, t + (b - t) * k], [x + 18, t + (b - t) * k]]) }]; },
  'ㅟ': (S) => { const x = X(S['jung.s']), [, b] = span(S['jung.s']), y = Math.min(b - 2, S['jung.h'].path[0][1] + 15); return [{ to: 'ㅝ', add: 'e', tap: true, at: [[[x - 18, y], [x, y]]] }]; },
  'ㅘ': (S) => stemAfter(S, 'jung.a', 'ㅙ'),
  'ㅝ': (S) => stemRight(S, 'ㅞ'),
};
function ticksR(S, to) {
  const s = S['jung.s'], [t, b] = span(s), y = S['jung.a'].path[0][1], x0 = X(s), x1 = S['jung.a'].path[1][0], d = (b - t) * .2;
  return [
    { to, add: 'a', map: { a: 'a2' }, tap: true, at: [d, d * 1.5].map((k) => [[x0, y - k], [x1, y - k]]) },
    { to, add: 'a2', tap: true, at: [d, d * 1.5].map((k) => [[x0, y + k], [x1, y + k]]) },
  ];
}
function ticksL(S, to) {
  const s = S['jung.s'], [t, b] = span(s), y = S['jung.e'].path[0][1], x0 = S['jung.e'].path[0][0], x1 = X(s), d = (b - t) * .2;
  return [
    { to, add: 'e', map: { e: 'e2' }, tap: true, at: [d, d * 1.5].map((k) => [[x0, y - k], [x1, y - k]]) },
    { to, add: 'e2', tap: true, at: [d, d * 1.5].map((k) => [[x0, y + k], [x1, y + k]]) },
  ];
}
function stemAfter(S, key, to) {
  const x = S[key].path[1][0], [t, b] = span(S['jung.s']);
  return [{ to, add: 's2', at: [[[x, t], [x, b]], [[x + 5, t + 4], [x + 5, b - 4]]] }];
}
function stemRight(S, to) {
  const x = X(S['jung.s']) + 16, [t, b] = span(S['jung.s']);
  return [{ to, add: 's2', at: [[[x, t], [x, b]], [[x + 5, t + 4], [x + 5, b - 4]]] }];
}
function tickUp(S, to) {
  const h = S['jung.h'].path, cx = (h[0][0] + h[1][0]) / 2, y = h[0][1];
  return [{ to, add: 'o', tap: true, at: [[[cx, y - 19], [cx, y]], [[cx, y - 14], [cx, y - 2]]] }];
}
function tickDown(S, to) {
  const h = S['jung.h'].path, cx = (h[0][0] + h[1][0]) / 2, y = h[0][1];
  return [{ to, add: 'u', tap: true, at: [[[cx, y], [cx, y + 21]], [[cx, y + 3], [cx, y + 16]]] }];
}
function twin(S, k, to) {
  const [[x, y0], [, y1]] = S['jung.' + k].path;
  const put = (dx) => [18, 26].map((d) => [[x + dx * d, y0], [x + dx * d, y1]]);
  return [
    { to, add: k, map: { [k]: k + '2' }, tap: true, at: put(-1) },
    { to, add: k + '2', tap: true, at: put(1) },
  ];
}
function stemSide(S, to) {
  return [{ to, add: 's', at: [[[97, 10], [97, 90]], [[90, 14], [90, 84]], [[104, 12], [104, 88]]] }];
}

const prefix = (part, map = {}) => Object.fromEntries(Object.entries(map).map(([a, b]) => [part + '.' + a, part + '.' + b]));

const cache = new Map();

/** 한 글자에 한 획을 더해 만들 수 있는 모든 변화. */
export function mutations(ch) {
  if (!isHangul(ch)) return [];
  if (cache.has(ch)) return cache.get(ch);
  const lay = layout(ch), { cho, jung, jong } = lay.parts, out = [];
  const box2abs = (box) => ([u, v]) => [box[0] + u * (box[2] - box[0]), box[1] + v * (box[3] - box[1])];
  const actual = (part) => { // 자음이 실제로 차지한 상자
    const pts = Object.entries(lay.strokes).filter(([k]) => k.startsWith(part + '.')).flatMap(([, s]) => s.path);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const cons = (part, jamo, rules) => {
    const box = actual(part), abs = box2abs(box);
    for (const r of rules || []) {
      const parts = { cho, jung, jong, [part]: r.to };
      if (part === 'jong' && !JONG.includes(r.to)) continue;
      out.push({ to: compose(parts), part, from: jamo, jamo: r.to, add: part + '.' + r.add, map: prefix(part, r.map), variants: r.variant ? { [part]: r.variant } : {}, tap: !!r.tap, at: typeof r.at === 'function' ? r.at(box, lay.weight, part) : r.at.map((p) => p.map(abs)) });
    }
  };
  cons('cho', cho, CONS[cho]);
  if (jong) cons('jong', jong, [...(CONS[jong] || []), ...(JONG_ONLY[jong] || [])]);
  else {
    const low = lay.cls === 'V' ? 92 : Math.max(...Object.values(lay.strokes).flatMap((s) => s.path.map((p) => p[1])));
    for (const r of NEW_JONG) {
      const at = [[52, low + 20, 25, 10], [52, low + 8, 23, 9], [52, low + 30, 24, 11]].map((a) => r.shape(...a));
      out.push({ to: compose({ cho, jung, jong: r.to }), part: 'jong', from: '', jamo: r.to, add: 'jong.' + r.add, map: {}, variants: {}, tap: false, closed: !!r.closed, at });
    }
  }
  for (const r of VOWEL[jung]?.(lay.strokes, lay.choBox) || []) {
    out.push({ to: compose({ cho, jung: r.to, jong }), part: 'jung', from: jung, jamo: r.to, add: 'jung.' + r.add, map: prefix('jung', r.map), variants: {}, tap: !!r.tap, at: r.at });
  }
  // 완성된 글자를 머릿속에 그리고 '그 자리'에 바로 긋는 사람도 있다. 새 배치에서의 획 자리도 후보로 넣는다.
  for (const m of out) m.at = m.at.concat([layout(m.to, m.variants).strokes[m.add].path]);
  cache.set(ch, out);
  return out;
}

/** 두 문장이 '한 획 차이'인가. 맞으면 {index, to}, 아니면 null */
export function oneStrokeApart(before, after) {
  const a = [...before], b = [...after];
  if (a.length !== b.length) return null;
  let index = -1;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (index >= 0) return null; index = i; }
  if (index < 0) return null;
  return mutations(a[index]).some((m) => m.to === b[index]) ? { index, from: a[index], to: b[index] } : null;
}

/** 한 획으로 갈 수 있는 이웃 글자(중복 없이) */
export const neighbors = (ch) => [...new Set(mutations(ch).map((m) => m.to))];
