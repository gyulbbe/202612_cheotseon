// 한글을 '획'으로 다루는 엔진.
// 글꼴 파일 없이, 자모마다 정의한 획(중심선)과 배치 규칙만으로 음절 11,172자를 그린다.
// 좌표계: 한 글자가 0~100 정사각형, y는 아래로 증가. 모든 좌표는 획의 중심선이다.

export const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
export const JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
export const JONG = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

const BASE = 0xac00;

export const isHangul = (ch) => {
  const c = ch.charCodeAt(0);
  return c >= BASE && c <= 0xd7a3;
};

export function decompose(ch) {
  const c = ch.charCodeAt(0) - BASE;
  if (c < 0 || c > 11171) return null;
  return { cho: CHO[Math.floor(c / 588)], jung: JUNG[Math.floor((c % 588) / 28)], jong: JONG[c % 28] };
}

export function compose({ cho, jung, jong = '' }) {
  return String.fromCharCode(BASE + CHO.indexOf(cho) * 588 + JUNG.indexOf(jung) * 28 + JONG.indexOf(jong));
}

// ───────────────────────── 획 도우미

const lerp = (a, b, t) => a + (b - a) * t;

function quad(p0, c, p1, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]);
  }
  return out;
}

function ellipse(cx, cy, rx, ry, n = 48) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 - (i / n) * Math.PI * 2; // 위에서 시작해 왼쪽으로 돈다(손글씨 ㅇ 방향)
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
}

// ───────────────────────── 자음

const DOUBLE = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };
const CLUSTER = {
  'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'],
  'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'],
};

// 자음이 상자 안에서 가질 수 있는 세로/가로 비율의 최대값. 넘으면 세로를 줄여 가운데에 둔다.
const MAX_ASPECT = { 'ㅇ': 1.08, 'ㅁ': 1.16, 'ㅂ': 1.3, 'ㄱ': 1.35, 'ㄴ': 1.25, 'ㄷ': 1.25, 'ㅍ': 1.1, 'ㅅ': 1.35, 'ㅈ': 1.3, 'ㅎ': 1.6, 'ㅊ': 1.55, 'ㄹ': 1.45, 'ㅋ': 1.35, 'ㅌ': 1.35 };
const MIN_ASPECT = { 'ㅇ': 0.92 };

function fitBox(jamo, box, valign = 0.5) {
  let [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0;
  const maxA = MAX_ASPECT[jamo] ?? 1.4;
  if (h / w > maxA) {
    const nh = w * maxA, slack = h - nh;
    y0 += slack * valign;
    y1 = y0 + nh;
  }
  const minA = MIN_ASPECT[jamo];
  if (minA && (y1 - y0) / w < minA) {
    const nw = (y1 - y0) / minA, slack = w - nw;
    x0 += slack / 2;
    x1 = x0 + nw;
  }
  return [x0, y0, x1, y1];
}

// ㅊ·ㅎ 꼭지 길이의 절반(자음 폭에 대한 비율)
const capHalf = (w) => Math.max(0.21, Math.min(0.29, 11 / w));

// slant: ㄱ·ㅋ의 세로획이 왼쪽 아래로 흐르는 정도(세로모음 앞 초성)
function consonantStrokes(jamo, box, { slant = 0, variant = 'gn', weight = 10 } = {}) {
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0;
  const P = (u, v) => [x0 + u * w, y0 + v * h];
  const line = (...pts) => ({ path: pts.map(([u, v]) => P(u, v)) });
  const under = (v) => [x0 + w / 2, y0 + v * h + 1.6]; // 가로획 속에서 시작하는 다리(위로 삐져나오지 않게 조금 내린다)
  // ㅅ의 두 다리. 한 줄기로 곧게 내려오다가 갈라진다.
  const legs = (top, c1, c2) => {
    const leg = (c, end) => ({ path: [top, ...quad([top[0], top[1] + 0.8], c, end)] });
    return { l: leg(c1, P(0, 1)), r: leg(c2, P(1, 1)) };
  };
  const G = () => (slant > 0
    ? { path: [P(0, 0), ...quad(P(1, 0), P(1 - slant * 0.06, 0.62), P(1 - slant, 1), 14)] }
    : line([0, 0], [1, 0], [1, 1]));
  // 기울어진 ㄱ에서 높이 v일 때의 x
  const gx = (v) => {
    if (!slant) return 1;
    const c = 1 - slant * 0.06;
    let lo = 0, hi = 1;
    for (let i = 0; i < 20; i++) {
      const t = (lo + hi) / 2;
      const y = 2 * (1 - t) * t * 0.62 + t * t;
      if (y < v) lo = t; else hi = t;
    }
    const t = lo, u = 1 - t;
    return u * u + 2 * u * t * c + t * t * (1 - slant);
  };
  switch (jamo) {
    case 'ㄱ': return { g: G() };
    case 'ㅋ': return { g: G(), m: line([0.02, 0.47], [gx(0.47), 0.47]) };
    case 'ㄴ': return { n: line([0, 0], [0, 1], [1, 1]) };
    case 'ㄷ': return { t: line([0, 0], [1, 0]), n: line([0, 0], [0, 1], [1, 1]) };
    case 'ㅌ': return { t: line([0, 0], [1, 0]), m: line([0, 0.5], [0.94, 0.5]), n: line([0, 0], [0, 1], [1, 1]) };
    case 'ㄹ': return { g: line([0, 0], [1, 0], [1, 0.5]), m: line([0, 0.5], [1, 0.5]), n: line([0, 0.5], [0, 1], [1, 1]) };
    case 'ㅁ': return variant === 'tnr'
      ? { t: line([0, 0], [1, 0]), n: line([0, 0], [0, 1], [1, 1]), r: line([1, 0], [1, 1]) }
      : { g: line([0, 0], [1, 0], [1, 1]), n: line([0, 0], [0, 1], [1, 1]) };
    case 'ㅂ': return { l: line([0, 0], [0, 1]), r: line([1, 0], [1, 1]), m: line([0, 0.46], [1, 0.46]), b: line([0, 1], [1, 1]) };
    case 'ㅍ': return { t: line([0, 0], [1, 0]), v: line([0.29, 0], [0.29, 1]), u: line([0.71, 0], [0.71, 1]), b: line([-0.02, 1], [1.02, 1]) };
    case 'ㅅ': return legs(P(0.5, 0), P(0.5, 0.58), P(0.5, 0.62));
    case 'ㅈ': return { t: line([0.03, 0], [0.97, 0]), ...legs(under(0), P(0.5, 0.6), P(0.5, 0.64)) };
    case 'ㅊ': { // 꼭지도 가로로 긋는 한 획이다. 새로 더한 획이 또렷하게 보이도록 몸통에서 떼어 놓는다.
      const b = Math.min(weight + 4.6, h * 0.42) / h, a = capHalf(w);
      return {
        k: line([0.5 - a, 0], [0.5 + a, 0]),
        t: line([0.03, b], [0.97, b]),
        ...legs(under(b), P(0.5, 0.72), P(0.5, 0.75)),
      };
    }
    case 'ㅇ': return { o: { path: ellipse(x0 + w / 2, y0 + h / 2, w / 2, h / 2), closed: true } };
    case 'ㅎ': {
      const b = Math.max(8, Math.min(weight + 4, h * 0.3)), a = capHalf(w); // 꼭지에서 가로획까지
      const ry = Math.min(w * 0.37, (h - b - weight - 2) / 2);
      const rx = Math.min(w * 0.45, Math.max(ry * 1.16, Math.min(ry * 2, weight * 1.25 + 1.5)));
      return {
        k: line([0.5 - a, 0], [0.5 + a, 0]),
        t: { path: [[x0, y0 + b], [x1, y0 + b]] },
        o: { path: ellipse(x0 + w / 2, y1 - ry, rx, ry), closed: true },
      };
    }
    default: throw new Error('자음 정의 없음: ' + jamo);
  }
}

// 겹자음을 포함해 상자에 채워 넣는다. 겹자음의 획 이름은 'a.'·'b.' 머리표를 붙인다.
function placeConsonant(jamo, box, opt = {}) {
  const pair = DOUBLE[jamo] ? [DOUBLE[jamo], DOUBLE[jamo]] : CLUSTER[jamo];
  if (!pair) return consonantStrokes(jamo, fitBox(jamo, box, opt.valign), opt);
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0;
  const twin = pair[0] === pair[1];
  const gap = (opt.gap ?? 13) + (twin && 'ㅅㅈ'.includes(pair[0]) ? 2.5 : 0); // 벌어진 다리끼리 닿지 않게
  const ratio = twin ? 0.5 : pair[0] === 'ㄴ' ? 0.44 : pair[0] === 'ㄹ' ? 0.52 : 0.5;
  const lw = (w - gap) * ratio, rw = (w - gap) * (1 - ratio);
  // 두 자음의 높이를 똑같이 맞춘다
  const maxH = Math.min(y1 - y0, Math.max(lw, rw) * 2.5);
  const cy = y0 + (y1 - y0 - maxH) * (opt.valign ?? 0.5);
  const slant = opt.slant || 0;
  const out = {};
  const L = consonantStrokes(pair[0], [x0, cy, x0 + lw, cy + maxH], { ...opt, slant: slant * 0.6 });
  const R = consonantStrokes(pair[1], [x1 - rw, cy, x1, cy + maxH], { ...opt, slant: slant * 0.6 });
  for (const k in L) out['a.' + k] = L[k];
  for (const k in R) out['b.' + k] = R[k];
  return out;
}

// ───────────────────────── 모음과 배치

const V_TYPE = new Set(['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅣ']);
const H_TYPE = new Set(['ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ']);
export const vowelClass = (j) => (V_TYPE.has(j) ? 'V' : H_TYPE.has(j) ? 'H' : 'M');

const seg = (x0, y0, x1, y1) => ({ path: [[x0, y0], [x1, y1]] });

// 받침마다 필요한 높이가 다르다. ㄹ·ㅌ·ㅎ처럼 가로획이 겹치는 받침에 자리를 더 준다.
const FIN_H = {
  'ㄱ': 19, 'ㄲ': 19, 'ㄳ': 21, 'ㄴ': 18, 'ㄵ': 22, 'ㄶ': 30, 'ㄷ': 20, 'ㄹ': 26, 'ㄺ': 25, 'ㄻ': 25, 'ㄼ': 25, 'ㄽ': 25, 'ㄾ': 25, 'ㄿ': 25, 'ㅀ': 30,
  'ㅁ': 20, 'ㅂ': 22, 'ㅄ': 22, 'ㅅ': 21, 'ㅆ': 21, 'ㅇ': 23, 'ㅈ': 22, 'ㅊ': 31, 'ㅋ': 22, 'ㅌ': 26, 'ㅍ': 21, 'ㅎ': 31,
};
const isWide = (j) => !!(DOUBLE[j] || CLUSTER[j]);
const TALL = new Set(['ㅊ', 'ㅎ']); // 꼭지가 있는 자음은 위로 조금 더 쓴다
const BOTTOM = 92;

// 세로모음: 줄기 위치와 초성이 쓸 수 있는 폭
const V_GEO = {
  'ㅣ': { s: 80, cho: [16, 56] },
  'ㅏ': { s: 69, a: 87, cho: [12, 49] },
  'ㅑ': { s: 69, a: 87, cho: [12, 49] },
  'ㅓ': { s: 82, e: 63, cho: [13, 48] },
  'ㅕ': { s: 82, e: 62, cho: [13, 47] },
  'ㅐ': { s: 65, s2: 85, cho: [10, 46] },
  'ㅒ': { s: 64, s2: 86, cho: [10, 45] },
  'ㅔ': { s: 68, s2: 87, e: 54, cho: [9, 40] },
  'ㅖ': { s: 68, s2: 87, e: 53, cho: [9, 39] },
};

function layoutV(cho, jung, jong) {
  const g = V_GEO[jung];
  const fin = !!jong;
  const wide = isWide(cho);
  const push = wide ? 3 : 0;
  const s = g.s + push, a = g.a && g.a + push * 0.6, s2 = g.s2 && g.s2 + push * 0.7, e = g.e && g.e + push;
  const cx = wide ? [g.cho[0] - 4, g.cho[1] + (g.e ? 1 : 3)] : g.cho;
  const fh = fin ? FIN_H[jong] : 0;
  const fy = BOTTOM - fh;                         // 받침 윗선
  const top = 8, bot = fin ? fy - 13 : 92;
  const tall = TALL.has(cho);
  const cb = fin
    ? [cx[0] + (wide ? 0 : 1), tall ? 6.5 : 11.5, cx[1], fy - (tall ? 14.5 : 16.5)]
    : [cx[0], tall ? 13 : 19, cx[1], tall ? 80 : 78];
  const mid = fin ? top + (bot - top) * 0.46 : 47;
  const d = fin ? (bot - top) * 0.185 : 12.5;
  const v = { s: seg(s, top, s, bot) };
  if (jung === 'ㅏ' || jung === 'ㅐ') v.a = seg(s, mid, a ?? s2, mid);
  if (jung === 'ㅑ' || jung === 'ㅒ') { v.a = seg(s, mid - d, a ?? s2, mid - d); v.a2 = seg(s, mid + d, a ?? s2, mid + d); }
  if (jung === 'ㅓ' || jung === 'ㅔ') v.e = seg(e, mid, s, mid);
  if (jung === 'ㅕ' || jung === 'ㅖ') { v.e = seg(e, mid - d, s, mid - d); v.e2 = seg(e, mid + d, s, mid + d); }
  if (s2) v.s2 = seg(s2, top - 1.5, s2, bot + 1.5);
  const right = s2 ? s2 : s + (jung === 'ㅏ' || jung === 'ㅑ' ? 5 : 2);
  const jx = isWide(jong) ? [17, Math.max(86, right)] : [27, right];
  return { choBox: cb, jongBox: [jx[0], fy, jx[1], BOTTOM], jung: v, slant: fin ? 0.6 : 0.66, valign: fin ? 0.45 : 0.5 };
}

function layoutH(cho, jung, jong) {
  const fin = !!jong;
  const up = jung === 'ㅗ' || jung === 'ㅛ', down = jung === 'ㅜ' || jung === 'ㅠ';
  const wide = isWide(cho), tall = TALL.has(cho);
  const cx = wide ? [16, 84] : [24.5, 75.5];
  let bar, tick, cb, fy = 0;
  if (!fin) {
    if (up) { bar = 84; tick = [64, 84]; cb = [cx[0], tall ? 6 : 13, cx[1], tall ? 52 : 50]; }
    else if (down) { bar = 61.5; tick = [61.5, 92]; cb = [cx[0], tall ? 5.5 : 11, cx[1], tall ? 47.5 : 44]; }
    else { bar = 79; cb = [cx[0], tall ? 11 : 16, cx[1], 58]; }
  } else {
    fy = BOTTOM + 0.5 - FIN_H[jong] + (tall ? 2.5 : 0);
    if (up) { bar = fy - (tall ? 12.5 : 14); tick = [bar - (tall ? 9.5 : 12), bar]; cb = [cx[0], tall ? 5 : 7.5, cx[1], tick[0] - (tall ? 9.5 : 10.5)]; }
    else if (down) { fy += 1; tick = [fy - (tall ? 21 : 23), fy - 11.5]; bar = tick[0]; cb = [cx[0], tall ? 5 : 7, cx[1], bar - (tall ? 12 : 14)]; }
    else { bar = fy - (tall ? 13 : 14); cb = [cx[0], tall ? 5.5 : 8, cx[1], bar - (tall ? 12.5 : 14)]; }
  }
  const v = { h: seg(11, bar, 89, bar) };
  const dx = 13;
  if (jung === 'ㅗ') v.o = seg(50, tick[0], 50, tick[1]);
  if (jung === 'ㅛ') { v.o = seg(50 - dx, tick[0], 50 - dx, tick[1]); v.o2 = seg(50 + dx, tick[0], 50 + dx, tick[1]); }
  if (jung === 'ㅜ') v.u = seg(50, tick[0], 50, tick[1]);
  if (jung === 'ㅠ') { v.u = seg(50 - dx, tick[0], 50 - dx, tick[1]); v.u2 = seg(50 + dx, tick[0], 50 + dx, tick[1]); }
  const jx = isWide(jong) ? [16, 84] : [25.5, 74.5];
  return { choBox: cb, jongBox: [jx[0], fy, jx[1], down ? BOTTOM + 1.5 : BOTTOM + 0.5], jung: v, slant: 0, valign: 0.5 };
}

const M_GEO = {
  'ㅘ': { s: 73, a: 89, right: 60 }, 'ㅙ': { s: 71, s2: 88, right: 58 }, 'ㅚ': { s: 83, right: 67 },
  'ㅝ': { s: 84, e: 67, right: 65 }, 'ㅞ': { s: 72, s2: 89, e: 59, right: 58 }, 'ㅟ': { s: 83, right: 67 }, 'ㅢ': { s: 83, right: 66 },
};

function layoutM(cho, jung, jong) {
  const g = M_GEO[jung];
  const fin = !!jong;
  const up = 'ㅘㅙㅚ'.includes(jung), down = 'ㅝㅞㅟ'.includes(jung);
  const wide = isWide(cho), tall = TALL.has(cho);
  const left = 10, cx = (left + g.right) / 2;
  const x0 = wide ? 11 : 16.5, x1 = wide ? g.right - 2 : g.right - 6.5;
  const top = 8;
  const fy = fin ? BOTTOM - FIN_H[jong] + (tall ? 2.5 : 0) : 0;
  const bot = fin ? fy - 13 : 92;
  let bar, tick, cb;
  if (!fin) {
    if (up) { bar = 75; tick = [58, 75]; cb = [x0, tall ? 6.5 : 14, x1, tall ? 47 : 45.5]; }
    else if (down) { bar = 59; tick = [59, 87]; cb = [x0, tall ? 5.5 : 12, x1, tall ? 45.5 : 43]; }
    else { bar = 75; cb = [x0, tall ? 12 : 17, x1, 56]; }
  } else {
    if (up) { bar = fy - (tall ? 12.5 : 14); tick = [bar - (tall ? 8.5 : 11), bar]; cb = [x0, tall ? 5 : 8, x1, tick[0] - (tall ? 10.2 : 10)]; }
    else if (down) { tick = [fy - (tall ? 21 : 23), fy - 12]; bar = tick[0]; cb = [x0, tall ? 5 : 7.5, x1, bar - (tall ? 12 : 13.5)]; }
    else { bar = fy - (tall ? 13 : 14); cb = [x0, tall ? 5.5 : 9, x1, bar - (tall ? 12.5 : 14)]; }
  }
  const v = { h: seg(left, bar, g.right, bar), s: seg(g.s, top, g.s, bot) };
  if (up) v.o = seg(cx, tick[0], cx, tick[1]);
  if (down) v.u = seg(cx, tick[0], cx, tick[1]);
  if (jung === 'ㅘ' || jung === 'ㅙ') { const y = top + (bot - top) * 0.42; v.a = seg(g.s, y, g.a ?? g.s2, y); }
  if (jung === 'ㅝ' || jung === 'ㅞ') { const y = fin ? Math.min(bot, bar + 13) : 75.5; v.e = seg(g.e, y, g.s, y); }
  if (g.s2) v.s2 = seg(g.s2, top - 1.5, g.s2, bot + 1.5);
  const jx = isWide(jong) ? [17, 86] : [27, g.s2 ? g.s2 : g.s + 1];
  return { choBox: cb, jongBox: [jx[0], fy, jx[1], BOTTOM], jung: v, slant: 0, valign: 0.5 };
}

// 획 수가 많을수록 가늘게. 빽빽한 글자의 속공간을 지킨다.
const COST = { 'ㄱ': 1, 'ㄴ': 1, 'ㄷ': 2, 'ㄹ': 3.4, 'ㅁ': 2, 'ㅂ': 3.2, 'ㅅ': 1.6, 'ㅇ': 1.4, 'ㅈ': 2.4, 'ㅊ': 3.2, 'ㅋ': 2, 'ㅌ': 3, 'ㅍ': 3.2, 'ㅎ': 4 };
const costOf = (j) => (!j ? 0 : DOUBLE[j] ? COST[DOUBLE[j]] * 2 + 0.6 : CLUSTER[j] ? COST[CLUSTER[j][0]] + COST[CLUSTER[j][1]] + 0.6 : COST[j]);
const V_COST = { 'ㅣ': 0.8, 'ㅡ': 0.8, 'ㅏ': 1.4, 'ㅓ': 1.6, 'ㅗ': 1.5, 'ㅜ': 1.5, 'ㅑ': 2, 'ㅕ': 2.2, 'ㅛ': 2, 'ㅠ': 2, 'ㅐ': 2.4, 'ㅔ': 2.6, 'ㅒ': 3, 'ㅖ': 3.2, 'ㅚ': 2.2, 'ㅟ': 2.2, 'ㅢ': 1.7, 'ㅘ': 2.8, 'ㅝ': 3, 'ㅙ': 3.6, 'ㅞ': 3.8 };

export function weightOf({ cho, jung, jong }) {
  const c = costOf(cho) + V_COST[jung] + costOf(jong) * 1.05 + (jong ? 0.7 : 0);
  return Math.max(7.9, Math.min(11.2, 12.2 - c * 0.42));
}

// 음절 하나의 배치. strokes: { 'cho.g': {path, closed}, 'jung.s': ..., 'jong.n': ... }
export function layout(ch, variants = {}) {
  const parts = typeof ch === 'string' ? decompose(ch) : ch;
  const { cho, jung, jong } = parts;
  const cls = vowelClass(jung);
  const L = cls === 'V' ? layoutV(cho, jung, jong) : cls === 'H' ? layoutH(cho, jung, jong) : layoutM(cho, jung, jong);
  const strokes = {};
  const weight = weightOf(parts);
  const choS = placeConsonant(cho, L.choBox, { weight, slant: L.slant, valign: L.valign, variant: variants.cho, gap: cls === 'V' ? 11 : 13 });
  for (const k in choS) strokes['cho.' + k] = choS[k];
  for (const k in L.jung) strokes['jung.' + k] = L.jung[k];
  if (jong) {
    const js = placeConsonant(jong, L.jongBox, { weight, slant: 0, valign: 0.5, variant: variants.jong, gap: 13 });
    for (const k in js) strokes['jong.' + k] = js[k];
  }
  return { ch: compose(parts), parts, strokes, weight, choBox: L.choBox, jongBox: L.jongBox, cls };
}
