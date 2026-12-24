// 손으로 그은 획이 '어느 글자의 어느 획'인지 알아낸다.
// 학습 모델 없이, 그을 수 있는 획의 후보(보통 문장당 수십 개)와 모양·자리를 견준다.

import { resample, pathLength } from './ink.js';
import { mutations } from './mutate.js';

const N = 28;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const centroid = (p) => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } return [x / p.length, y / p.length]; };

function meanDist(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += dist(a[i], b[i]); return s / a.length; }

function closedDist(u, p) { // 동그라미: 시작점과 방향이 달라도 같은 모양으로 본다
  let best = Infinity;
  for (const q of [p, p.slice().reverse()]) {
    for (let k = 0; k < N; k += 2) {
      let s = 0;
      for (let i = 0; i < N; i++) s += dist(u[i], q[(i + k) % N]);
      best = Math.min(best, s / N);
    }
  }
  return best;
}

const templates = new WeakMap();
function template(m) {
  if (!templates.has(m)) {
    templates.set(m, m.at.map((p) => { const r = resample(p, N, !!m.closed), c = centroid(r); return { r, c, z: r.map((q) => [q[0] - c[0], q[1] - c[1]]), len: pathLength(p) }; }));
  }
  return templates.get(m);
}

const turning = (p) => { // 획이 도는 정도(동그라미 판별)
  let s = 0;
  for (let i = 2; i < p.length; i++) {
    const a = Math.atan2(p[i - 1][1] - p[i - 2][1], p[i - 1][0] - p[i - 2][0]);
    const b = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
    let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    s += d;
  }
  return Math.abs(s);
};

// 손떨림 지우기: 너무 촘촘한 점을 솎고 이웃과 평균 낸다(양 끝은 지킨다)
export function steady(p, gap = 2.2) {
  if (p.length < 4) return p;
  const q = [p[0]];
  for (const a of p.slice(1, -1)) if (dist(a, q.at(-1)) >= gap) q.push(a);
  q.push(p.at(-1));
  for (let k = 0; k < 2; k++) for (let i = 1; i < q.length - 1; i++) q[i] = [(q[i - 1][0] + q[i][0] * 2 + q[i + 1][0]) / 4, (q[i - 1][1] + q[i][1] * 2 + q[i + 1][1]) / 4];
  return q;
}

/** 그은 획과 변화 하나의 거리(작을수록 비슷함). points는 글자 좌표계(0~100) */
export function cost(points, m) {
  const len = pathLength(points);
  const isTap = len < 7;
  if (isTap) { // 톡 찍기: 짧은 획을 놓을 자리만 본다
    if (!m.tap) return Infinity;
    const c = centroid(points);
    return Math.min(...template(m).map((t) => dist(c, t.c))) * .85 + 4;
  }
  const u = resample(points, N), uc = centroid(u), uz = u.map((q) => [q[0] - uc[0], q[1] - uc[1]]);
  const gap = dist(points[0], points[points.length - 1]);
  const loop = gap < Math.max(12, len * .3) && turning(resample(points, 16)) > 3.6;
  if (!!m.closed !== loop) return Infinity;
  let best = Infinity;
  for (const t of template(m)) {
    const shape = m.closed ? closedDist(uz, t.z) : Math.min(meanDist(uz, t.z), meanDist(uz.slice().reverse(), t.z));
    // 짧은 획은 방향보다 자리가, 긴 획은 모양이 중요하다
    const place = dist(uc, t.c);
    const short = m.tap ? .75 : 1;
    best = Math.min(best, shape * 1.15 * short + place * .62);
  }
  return best;
}

export const LIMIT = 17;

/**
 * glyphs: [{ch, x, y, size}] 화면에 놓인 글자들. points: 화면 좌표.
 * prefer: {index, to} 정답. 비슷하게 가까우면 정답 쪽으로 읽어 준다(손가락은 두껍다).
 */
export function recognize(points, glyphs, prefer) {
  const cands = [];
  glyphs.forEach((g, index) => {
    const k = 100 / g.size;
    const local = steady(points.map(([x, y]) => [(x - g.x) * k, (y - g.y) * k]));
    const c = centroid(local);
    if (c[0] < -45 || c[0] > 145 || c[1] < -45 || c[1] > 160) return;
    for (const m of mutations(g.ch)) {
      const d = cost(local, m);
      if (d < Infinity) cands.push({ index, m, d });
    }
  });
  cands.sort((a, b) => a.d - b.d);
  const top = cands[0];
  if (prefer) {
    const want = cands.find((c) => c.index === prefer.index && c.m.to === prefer.to);
    if (want && want.d < LIMIT * 1.18 && want.d < (top.d + 3.2) * 1.3) return { ...want, ok: true };
  }
  if (!top || top.d > LIMIT) return { ok: false, near: top || null };
  return { ...top, ok: true };
}
