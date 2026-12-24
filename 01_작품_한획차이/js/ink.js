// 획의 중심선을 두께가 있는 면으로 바꾼다. SVG와 캔버스가 같은 외곽선 문자열을 쓴다.

const f = (n) => Math.round(n * 100) / 100;

function tangents(path, closed) {
  const n = path.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = closed ? path[(i - 1 + n) % n] : path[Math.max(0, i - 1)];
    const b = closed ? path[(i + 1) % n] : path[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    out.push([dx / l, dy / l]);
  }
  return out;
}

// 꺾이는 점에서 두 변의 바깥선이 만나는 자리(마이터)
function offsetPoint(prev, p, next, h, side) {
  const u = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const d1 = prev ? u(prev, p) : u(p, next), d2 = next ? u(p, next) : d1;
  const n1 = [d1[1] * side, -d1[0] * side], n2 = [d2[1] * side, -d2[0] * side];
  let mx = n1[0] + n2[0], my = n1[1] + n2[1];
  const l = Math.hypot(mx, my);
  if (l < 1e-4) return [p[0] + n1[0] * h, p[1] + n1[1] * h];
  mx /= l; my /= l;
  const k = Math.min(h / Math.max(0.2, mx * n1[0] + my * n1[1]), h * 2.2);
  return [p[0] + mx * k, p[1] + my * k];
}

/** 중심선 → 외곽선 d 문자열. round만큼 모서리를 둥글릴 수 있게 그만큼 얇게 만든다(선으로 보충). */
export function outline(stroke, weight, round = 1.5) {
  const h = weight / 2 - round;
  const { path, closed } = stroke;
  if (closed) {
    const n = path.length;
    const ring = (side) => path.map((p, i) => offsetPoint(path[(i - 1 + n) % n], p, path[(i + 1) % n], h, side));
    const poly = (pts) => 'M' + pts.map((q) => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
    return poly(ring(1)) + poly(ring(-1).reverse());
  }
  const t = tangents(path, false);
  const n = path.length;
  const ext = path.map((p) => p.slice());
  ext[0] = [path[0][0] - t[0][0] * h, path[0][1] - t[0][1] * h];
  ext[n - 1] = [path[n - 1][0] + t[n - 1][0] * h, path[n - 1][1] + t[n - 1][1] * h];
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    L.push(offsetPoint(ext[i - 1], ext[i], ext[i + 1], h, 1));
    R.push(offsetPoint(ext[i - 1], ext[i], ext[i + 1], h, -1));
  }
  return 'M' + L.concat(R.reverse()).map((q) => f(q[0]) + ' ' + f(q[1])).join('L') + 'Z';
}

/** 길이를 따라 고르게 n개로 다시 찍는다. */
export function resample(path, n = 48, closed = false) {
  const pts = closed ? path.concat([path[0]]) : path;
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = d[d.length - 1];
  const out = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const s = (total * i) / (closed ? n : n - 1);
    while (j < d.length - 1 && d[j] < s) j++;
    const seg = d[j] - d[j - 1] || 1;
    const t = Math.max(0, Math.min(1, (s - d[j - 1]) / seg));
    out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t]);
  }
  return out;
}

export const pathLength = (p) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
