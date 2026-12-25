// 장면: 글자 뒤에서 움직이는 평면 도형들. 각 함수는 (t초) → 그 순간의 그림을 그린다.
// 바탕색의 옅은 색·짙은 색만 써서 글자를 가리지 않는다.

import { ease, calm, rng } from './theme.js';

const TAU = Math.PI * 2;
const up = (t, d = 0.9, delay = 0) => ease.out(Math.min(1, Math.max(0, (t - delay) / d)));
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

function poly(c, pts, close = true) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); }
function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }
function at(c, x, y, rot, k, draw) { c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); draw(c); c.restore(); }

const heart = (c) => { c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-13, -1, -9, -12, 0, -5); c.bezierCurveTo(9, -12, 13, -1, 0, 8); c.fill(); };
const petal = (c) => { c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(-9, 2, -7, -9, -1.4, -9); c.lineTo(0, -6.4); c.lineTo(1.4, -9); c.bezierCurveTo(7, -9, 9, 2, 0, 10); c.fill(); };
const leaf = (c) => { c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(-10, 4, -7, -9, 0, -13); c.bezierCurveTo(7, -9, 10, 4, 0, 12); c.fill(); };
const spark = (c) => { c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3.4 : 10, a = i * TAU / 8 - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); };
const tune = (c) => { c.save(); c.rotate(-0.35); c.beginPath(); c.ellipse(-3, 9, 5.6, 4, 0, 0, TAU); c.fill(); c.restore(); c.fillRect(4, -14, 2.2, 22); poly(c, [[4, -14], [13, -9], [13, -4], [4, -9]]); c.fill(); };
const foot = (c) => { c.beginPath(); c.ellipse(0, -5, 4.6, 7.4, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0.6, 8, 3.6, 4, 0, 0, TAU); c.fill(); };

// 위에서 아래로 흩날리는 것들(눈·꽃잎·낙엽)의 공통 움직임
const drift = (n, R, { w, h }, make) => { const L = many(n, () => ({ x: R() * w, y: R() * h, v: 26 + R() * 44, a: R() * TAU, s: 0.6 + R(), k: R() })); return (t, f) => L.forEach((o) => { const y = (o.y + o.v * t) % (h + 60) - 30; make(o, o.x + Math.sin(t * 0.8 * o.s + o.a) * 22, y, up(t, 0.8, o.k * 0.5), f); }); };

const FX = {
  ray({ c, w, h, x, y, T }) {
    const R = Math.hypot(w, h), n = 15;
    return (t) => { c.fillStyle = T.tint; const g = up(t, 0.95) * R; for (let i = 0; i < n; i++) { const a = i * TAU / n + t * 0.05, b = a + TAU / n * 0.5; poly(c, [[x, y], [x + Math.cos(a) * g, y + Math.sin(a) * g], [x + Math.cos(b) * g, y + Math.sin(b) * g]]); c.fill(); } };
  },
  sun({ c, w, h, T }) {
    const r = Math.min(w, h) * 0.4;
    return (t) => {
      const cx = w * 0.5, cy = h + r - up(t, 1.6) * r * 1.35;
      c.strokeStyle = T.tint; c.lineWidth = r * 0.07; c.lineCap = 'round';
      for (let i = 0; i < 28; i++) { const a = i * TAU / 28 + t * 0.04, g = up(t, 1.2, 0.35), r0 = r * 1.2, r1 = r * (1.2 + (i % 2 ? 0.26 : 0.5) * g); c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.stroke(); }
      c.fillStyle = T.tint; disc(c, cx, cy, r);
    };
  },
  snow({ c, w, h, T, R, white }) {
    const f = drift(64, R, { w, h }, (o, x, y, g) => { c.globalAlpha = 0.9; disc(c, x, y, (2.5 + o.k ** 2 * 9) * g); });
    return (t) => { c.fillStyle = white ? T.deep : T.bg === '#1c2566' ? '#5b6bd0' : '#fff'; f(t); };
  },
  rain({ c, w, h, T, R }) {
    const L = many(56, () => ({ x: R() * (w + 160), y: R() * h, v: 520 + R() * 260, l: 26 + R() * 40 })), P = many(9, () => ({ x: R() * w, y: h * (0.8 + R() * 0.18), d: R() * 1.6 }));
    return (t) => {
      c.strokeStyle = T.deep; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
      L.forEach((o) => { const y = (o.y + o.v * t) % (h + 120) - 60, x = o.x - y * 0.16; c.moveTo(x, y); c.lineTo(x - o.l * 0.16, y + o.l); }); c.stroke();
      P.forEach((o) => { const u = ((t + o.d) % 1.6) / 1.6; c.globalAlpha = 1 - u; c.beginPath(); c.ellipse(o.x, o.y, 6 + u * 40, 2 + u * 11, 0, 0, TAU); c.stroke(); }); c.globalAlpha = 1;
    };
  },
  petal({ c, w, h, T, R, pink }) {
    const f = drift(30, R, { w, h }, (o, x, y, g, t) => at(c, x, y, o.a + t * 0.7 * o.s, (0.9 + o.k * 1.1) * g, (q) => { q.fillStyle = o.k > 0.55 ? T.tint : pink ? '#fff' : '#ff9dbd'; petal(q); }));
    return (t) => f(t, t);
  },
  leaf({ c, w, h, T, R }) {
    const f = drift(22, R, { w, h }, (o, x, y, g, t) => at(c, x, y, o.a + Math.sin(t * o.s) * 0.9, (1.1 + o.k * 1.5) * g, (q) => { q.fillStyle = o.k > 0.5 ? T.tint : T.deep; leaf(q); q.strokeStyle = T.bg; q.lineWidth = 1; q.beginPath(); q.moveTo(0, 9); q.lineTo(0, -8); q.stroke(); }));
    return (t) => f(t, t);
  },
  star({ c, w, h, T, R, rim, text }) {
    const L = many(34, (i) => ({ x: ((i * 0.618 + R() * 0.12) % 1) * w, y: ((i + R()) / 34) * h, k: i % 6 ? 0.35 + R() * 0.7 : 1.7 + R() * 1.5, a: R() * TAU, d: R() * 0.9 }));
    const top = rim[0] + 24, low = h - rim[1] - 30;
    for (const o of L) if (o.k > 1.5) { // 큰 별은 글이 놓이는 띠와 큰 글자를 비켜 빈 곳에 뜬다
      o.y = Math.min(low, Math.max(top, o.y)); o.x = Math.min(w - (rim[2] ?? 0) - 24, o.x);
      if (!text || o.y < text[0] - 34 || o.y > text[1] + 34) continue;
      const over = [top, text[0] - 34], under = [text[1] + 34, low], [a, b] = over[1] - over[0] > under[1] - under[0] ? over : under;
      if (b - a < 20) o.k = 0.8; else o.y = a + (b - a) * o.d / 0.9;
    }
    return (t) => { L.forEach((o, i) => { c.fillStyle = i % 6 ? (T.bg === '#1c2566' ? '#6d7ce0' : T.tint) : '#ffd319'; at(c, o.x, o.y, o.a * 0.1, o.k * up(t, 0.6, o.d) * (0.72 + 0.28 * Math.sin(t * 1.7 + o.a)), spark); }); };
  },
  wave({ c, w, h, T }) {
    return (t) => [[0.62, T.tint, 0.5, 0], [0.74, T.deep, 0.8, 2], [0.86, T.tint, 1.1, 4]].forEach(([k, col, v, p], i) => {
      const y = h - (h * (1 - k)) * up(t, 1.1, i * 0.12), A = 10 + i * 3; c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
      for (let q = 0; q <= w + 12; q += 12) c.lineTo(q, y + Math.sin(q / (70 + i * 16) + t * v + p) * A);
      c.lineTo(w, h); c.fill();
    });
  },
  bub({ c, w, h, T, R }) {
    const L = many(26, () => ({ x: R() * w, y: R() * h, r: 5 + R() ** 2 * 44, v: 20 + R() * 34, a: R() * TAU, f: R() > 0.45 }));
    return (t) => L.forEach((o) => { const y = h + 60 - ((h - o.y + o.v * t) % (h + 120)), g = up(t, 0.7); c.fillStyle = c.strokeStyle = T.tint; c.lineWidth = 3; c.beginPath(); c.arc(o.x + Math.sin(t + o.a) * 12, y, o.r * g, 0, TAU); if (o.f) c.fill(); else c.stroke(); });
  },
  coin({ c, w, h, T, R }) {
    const L = many(26, () => ({ x: R() * w, r: 11 + R() * 14, d: R() * 1.5, a: R() * TAU, y: h - R() * h * 0.16 }));
    return (t) => L.forEach((o) => {
      const u = Math.max(0, t - o.d), fall = 0.9, k = Math.min(1, u / fall), land = o.y - o.r;
      const y = k < 1 ? -40 + (land + 40) * k * k : land - Math.abs(Math.sin((u - fall) * 6)) * 34 * Math.exp(-(u - fall) * 3.4);
      const sq = k < 1 || u - fall < 1.2 ? Math.abs(Math.cos(o.a + u * 5)) * 0.8 + 0.2 : 1;
      c.save(); c.translate(o.x, y); c.scale(sq, 1); c.fillStyle = T.deep; disc(c, 0, 0, o.r); c.strokeStyle = T.tint; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, o.r * 0.68, 0, TAU); c.stroke(); c.restore();
    });
  },
  conf({ c, w, h, x, y, T, R }) {
    const cols = [T.tint, T.deep, '#fff', T.deep]; // 빨강은 더한 획에만 쓴다
    const L = many(110, (i) => { const a = -Math.PI / 2 + (R() - 0.5) * 2.6, v = 340 + R() * 760; return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: R() * TAU, s: 3 + R() * 6, l: 6 + R() * 13, c: cols[i % 4], w: (R() - 0.5) * 9, x: R() * w, e: R() }; });
    return (t) => L.forEach((o) => {
      const d = 1 - Math.exp(-2.1 * t), px = x + o.vx * d / 2.1 + Math.sin(t * 2 + o.r) * 10, py = y + o.vy * d / 2.1 + 92 * t * t * (0.55 + o.e * 0.5);
      if (py > h + 20) { if (o.e > 0.5) at(c, o.x, h - 5 - o.e * 12, o.r, 1, (q) => { q.fillStyle = o.c; q.fillRect(-o.l / 2, -o.s / 2, o.l, o.s); }); return; }
      at(c, px, py, o.r + o.w * t, 1, (q) => { q.fillStyle = o.c; q.scale(1, Math.cos(t * 5 + o.r)); q.fillRect(-o.l / 2, -o.s / 2, o.l, o.s); });
    });
  },
  heart({ c, w, h, T, R }) {
    const L = many(24, () => ({ x: R() * w, y: R() * h, v: 24 + R() * 46, k: 1 + R() ** 2 * 5, a: R() * TAU, z: R() }));
    return (t) => L.forEach((o) => { const y = h + 70 - ((h - o.y + o.v * t) % (h + 140)); c.fillStyle = o.z > 0.8 ? '#fff' : o.z > 0.4 ? T.tint : T.deep; at(c, o.x + Math.sin(t * 0.9 + o.a) * 14, y, Math.sin(t + o.a) * 0.24, (o.z > 0.8 ? 1.3 : o.k) * up(t, 0.7, o.z * 0.4), heart); });
  },
  pop({ c, w, h, x, y, size, T, R }) {
    const n = 18, S = many(n * 2, (i) => (i % 2 ? 0.66 : 0.92 + R() * 0.3));
    return (t) => {
      const g = t < 0.42 ? ease.back(t / 0.42) : 1 + Math.sin(t * 2.4) * 0.012, r = Math.max(size * 1.15, Math.min(w, h) * 0.38) * g;
      const star = (k, col, rot) => { c.fillStyle = col; poly(c, S.map((s, i) => { const a = i * Math.PI / n + rot; return [x + Math.cos(a) * r * s * k, y + Math.sin(a) * r * s * k]; })); c.fill(); };
      star(1.32, T.deep, 0.06); star(1.08, T.tint, 0);
    };
  },
  zzz({ c, w, h, T, R }) {
    const L = many(13, (i) => ({ d: i * 0.42, x: w * (0.1 + R() * 0.8), s: 1 + R() * 2.4, a: R() * TAU }));
    return (t) => L.forEach((o) => { const u = ((t + 3 - o.d) % 5.5 + 5.5) % 5.5 / 5.5; c.strokeStyle = T.bg === '#1c2566' ? (o.s > 2.1 ? '#3d4bb0' : '#5b6bd0') : o.s > 2.1 ? T.tint : T.deep; c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round'; c.globalAlpha = Math.min(1, (1 - u) * 2.2, t * 2); at(c, o.x + Math.sin(u * 7 + o.a) * 26, h * 0.98 - u * h * 0.9, -0.18, o.s * (0.6 + u), (q) => { poly(q, [[-8, -8], [8, -8], [-8, 8], [8, 8]], false); q.stroke(); }); c.globalAlpha = 1; });
  },
  crack({ c, w, h, x, y, T, R }) {
    const len = Math.hypot(w, h), L = many(11, (i) => { let a = i * TAU / 11 + R() * 0.4, px = x, py = y; const pts = [[x, y]]; for (let s = 0; s < 9; s++) { a += (R() - 0.5) * 0.9; px += Math.cos(a) * len * 0.09; py += Math.sin(a) * len * 0.09; pts.push([px, py]); a += (i * TAU / 11 - a) * 0.4; } return { pts, w: 2 + R() * 4 }; });
    return (t) => { const g = up(t, 0.55) * 9; c.strokeStyle = T.tint; c.lineJoin = 'miter'; L.forEach((o) => { c.lineWidth = o.w; const k = Math.floor(g), p = o.pts.slice(0, k + 1); if (k < 9) { const a = o.pts[k], b = o.pts[k + 1], u = g - k; p.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } poly(c, p, false); c.stroke(); }); [0.16, 0.34].forEach((r, i) => { const v = up(t, 0.5, 0.2 + i * 0.12); if (!v) return; c.lineWidth = 2.5; c.globalAlpha = v; L.forEach((o, j) => { const q = L[(j + 1) % 11], n = Math.round(r * 11); c.beginPath(); c.moveTo(...o.pts[n]); c.lineTo(...q.pts[n]); c.stroke(); }); c.globalAlpha = 1; }); };
  },
  note({ c, w, h, T, R }) {
    const L = many(15, (i) => ({ o: i / 15, k: 1.1 + R() * 1.7, a: R() * TAU }));
    return (t) => {
      c.strokeStyle = T.deep; c.lineWidth = 2; const g = up(t, 1);
      const Y = (q, j) => h * 0.66 + j * h * 0.045 + Math.sin(q / w * 5 + t * 0.5) * h * 0.06;
      for (let j = 0; j < 5; j++) { c.beginPath(); for (let q = 0; q <= w * g; q += 10) c.lineTo(q, Y(q, j)); c.stroke(); }
      L.forEach((o, i) => { const q = ((o.o + t * 0.035) % 1) * (w + 60) - 30; c.fillStyle = i % 3 ? T.tint : T.deep; if (q < w * g) at(c, q, Y(q, (i * 3) % 5) - 8, Math.sin(t * 2 + o.a) * 0.16, o.k, tune); });
    };
  },
  step({ c, w, h, T }) {
    const n = 13, P = many(n, (i) => { const u = i / (n - 1), x = w * (-0.02 + u * 1.04), y = h * (0.93 - u * 0.74) + Math.sin(u * 7) * h * 0.06, v = 1e-2, dx = w * 1.04, dy = -h * 0.74 + Math.cos(u * 7) * 7 * h * 0.06, a = Math.atan2(dy, dx) + Math.PI / 2, s = i % 2 ? 1 : -1, L = Math.hypot(dx, dy) + v; return { x: x + (-dy / L) * 17 * s, y: y + (dx / L) * 17 * s, a, s }; });
    return (t) => { const k = (t * 5) % (n + 14); P.forEach((o, i) => { const v = t < 3 ? Math.min(1, Math.max(0, t * 5 - i)) : 1; c.globalAlpha = v * (i > k - 3 && i <= k ? 1 : 0.72); c.fillStyle = T.tint; at(c, o.x, o.y, o.a, 2.5 * (0.8 + 0.2 * v), (q) => { q.scale(o.s, 1); foot(q); }); }); c.globalAlpha = 1; };
  },
  paper({ c, w, h, T, R, white }) {
    const L = many(12, () => ({ x: R() * w, y: R() * h, k: 0.7 + R() * 1.1, a: (R() - 0.5) * 1.3, s: R() * TAU, v: 14 + R() * 24, n: 2 + Math.floor(R() * 3) }));
    return (t) => L.forEach((o) => { const y = (o.y + o.v * t) % (h + 160) - 80, g = up(t, 0.7); at(c, o.x + Math.sin(t * 0.7 + o.s) * 26, y, o.a + Math.sin(t * 0.9 + o.s) * 0.22, o.k * g, (q) => { q.fillStyle = white ? T.tint : T.tint; q.fillRect(-26, -36, 52, 72); poly(q, [[14, -36], [26, -24], [14, -24]]); q.fillStyle = T.deep; q.fill(); for (let i = 0; i < o.n + 2; i++) q.fillRect(-17, -16 + i * 10, i === o.n + 1 ? 18 : 34, 3); }); });
  },
  dot({ c, w, h, x, y, T }) {
    const g = Math.max(22, Math.min(30, w / 22)), far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    return (t) => {
      c.fillStyle = T.tint; const front = t * 760;
      for (let j = 0, q = g / 2; q < h + g; q += g, j++) for (let p = (j % 2 ? g : g / 2); p < w + g; p += g) {
        const d = Math.hypot(p - x, q - y), on = Math.min(1, Math.max(0, (front - d) / 120)), wave = Math.exp(-(((front - d) / 90) ** 2)) * 0.5;
        const r = g * (0.1 + 0.32 * (d / far) + wave * 0.5 + 0.02 * Math.sin(t * 1.6 + d / 46)) * on;
        if (r > 0.4) disc(c, p, q, Math.min(r, g * 0.62));
      }
    };
  },
};
export const KINDS = Object.keys(FX);

const LIFE = 16; // 초. 그 뒤에는 멈춘 그림으로 남는다(배터리)

/** canvas에 장면을 튼다. rim: [위, 아래, 오른쪽] 글이 놓이는 띠의 두께. text: 큰 글자가 차지한 [위, 아래] 자리. 멈추는 함수를 돌려준다. */
export function fx(canvas, kind, { x, y, size, theme: T, still, w, h, seed = 7, dpr, rim = [0, 0], text }) {
  const c = canvas.getContext('2d');
  w ??= canvas.clientWidth; h ??= canvas.clientHeight;
  dpr ??= Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const draw = FX[kind]({ c, w, h, x: x ?? w / 2, y: y ?? h / 2, size: size ?? w / 3, T, rim, text, R: rng(seed), white: T.bg === '#ffffff', pink: T.bg === '#ffb8cf' });
  const frame = (t) => { c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.globalAlpha = 1; draw(t); };
  if (still || calm()) { frame(typeof still === 'number' ? still : 2.6); return () => {}; }
  let run = true;
  const t0 = performance.now();
  const loop = (now) => { if (!run) return; const t = Math.max(0, (now - t0) / 1000); frame(t); if (t < LIFE) requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return () => { run = false; };
}
