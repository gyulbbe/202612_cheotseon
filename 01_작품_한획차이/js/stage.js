// 무대: 문장을 그리고, 손가락이 긋는 획을 받아 글자에 붙이고, 색이 번지게 한다.

import { typeset, glyph } from './type.js';
import { outline, resample, pathLength } from './ink.js';
import { mutations } from './mutate.js';
import { recognize } from './gesture.js';
import { THEMES, HOT, tween, ease, calm } from './theme.js';
import { fx } from './fx.js';
import { sound } from './sound.js';

const NS = 'http://www.w3.org/2000/svg';
const S = (name, attrs = {}, parent) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
const lerp = (a, b, t) => a + (b - a) * t;
const mid = (p) => { const n = p.length; return [p.reduce((s, q) => s + q[0], 0) / n, p.reduce((s, q) => s + q[1], 0) / n]; };

// 두 획 사이를 잇는 중간 모양. 양쪽의 꺾이는 점을 모두 지켜 모서리가 뭉개지지 않는다.
function blend(a, b, closed) {
  let A, B;
  if (closed) {
    B = resample(b, 48, true); A = resample(a, 48, true);
    const area = (p) => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0);
    if (area(A) * area(B) < 0) A.reverse();
    const ca = mid(A), cb = mid(B), ang = (p, c) => Math.atan2(p[1] - c[1], p[0] - c[0]), want = ang(B[0], cb);
    let k = 0, best = 9;
    A.forEach((q, i) => { const d = Math.abs(Math.atan2(Math.sin(ang(q, ca) - want), Math.cos(ang(q, ca) - want))); if (d < best) { best = d; k = i; } });
    A = A.slice(k).concat(A.slice(0, k));
  } else {
    if (Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) > Math.hypot(a[0][0] - b.at(-1)[0], a[0][1] - b.at(-1)[1])) a = a.slice().reverse();
    const marks = (p) => { let s = 0; const L = pathLength(p) || 1; return p.map((q, i) => (i ? (s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1])) / L : 0)); };
    const ma = marks(a), mb = marks(b);
    const ts = [...ma, ...mb].sort((x, y) => x - y).filter((t, i, l) => !i || t - l[i - 1] > 1e-3);
    const at = (p, m, t) => { let i = 1; while (i < m.length - 1 && m[i] < t) i++; const u = Math.max(0, Math.min(1, (t - m[i - 1]) / (m[i] - m[i - 1] || 1))); return [lerp(p[i - 1][0], p[i][0], u), lerp(p[i - 1][1], p[i][1], u)]; };
    A = ts.map((t) => at(a, ma, t)); B = ts.map((t) => at(b, mb, t));
  }
  return (t) => A.map((q, i) => [lerp(q[0], B[i][0], t), lerp(q[1], B[i][1], t)]);
}

const curve = (p) => { // 손으로 그은 점들을 매끈하게
  if (p.length < 2) return `M${p[0][0]} ${p[0][1]}h.01`;
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0]} ${p[i][1]} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`;
  return d + `L${p.at(-1)[0]} ${p.at(-1)[1]}`;
};

export class Stage {
  /** insets(): 글자를 놓지 않을 { top, bottom, right }. paint(theme): 바깥 글씨 색을 맞춘다. */
  constructor(host, { insets, paint }) {
    Object.assign(this, { host, insets, paint, layer: null, texts: [], cells: [], step: 0, want: null, turn: 0 });
    this.back = host.appendChild(document.createElement('div'));
    this.back.className = 'absolute inset-0';
    this.top = S('svg', { class: 'pointer-events-none absolute inset-0 h-full w-full overflow-visible', 'aria-hidden': 'true' }, host);
    this.#listen();
    new ResizeObserver(() => this.relayout()).observe(host);
  }

  // ───────── 조판

  /** 이 장면에서 차례로 보여 줄 문장들. 모두 같은 자리에 놓인다. */
  compose(texts, opt = {}) {
    Object.assign(this, { texts, opt, step: 0 });
    this.#measure();
  }

  #measure() {
    const r = this.host.getBoundingClientRect(), i = this.insets(), room = r.width - (i.right ?? 0), wide = room >= 640;
    const w = Math.min(room - (wide ? 96 : 48), this.opt.maxWidth ?? 980), h = Math.max(100, r.height - i.top - i.bottom);
    const t = typeset(this.texts, w, h, { gap: wide ? 0.05 : 0.045, align: wide ? 'center' : 'left' }); // 넓은 화면은 아래 글과 함께 가운데로
    const x0 = (room - t.width) / 2, y0 = i.top + Math.max(0, (h - t.height) * 0.46);
    this.cells = t.cells.map((c) => ({ ...c, x: c.x + x0, y: c.y + y0 }));
    this.size = [r.width, r.height];
  }

  /** 화면 크기가 달라졌을 때 다시 놓는다. */
  relayout() {
    if (!this.layer || this.busy || !this.texts.length) return;
    const r = this.host.getBoundingClientRect();
    if (Math.abs(r.width - this.size[0]) < 1 && Math.abs(r.height - this.size[1]) < 1) return;
    this.#measure();
    const old = this.layer;
    this.layer = this.#build(old.text, old.theme, old.marks, old.variants);
    this.back.replaceChildren(this.layer.el);
    old.stop?.();
    if (old.fx) this.#play(old.fx, true);
    this.hintAgain?.();
    this.onrelayout?.();
  }

  #build(text, theme, marks = {}, variants = {}) {
    const T = THEMES[theme], [w, h] = this.size;
    const el = document.createElement('div');
    el.className = 'absolute inset-0 overflow-hidden';
    el.style.cssText = `background:${T.bg};color:${T.fg}`;
    const cv = el.appendChild(document.createElement('canvas'));
    cv.className = 'absolute inset-0 h-full w-full';
    cv.setAttribute('aria-hidden', 'true');
    const svg = S('svg', { class: 'ink absolute inset-0 h-full w-full', width: w, height: h, 'aria-hidden': 'true' }, el);
    const chars = [...text], nodes = new Map();
    for (const c of this.cells) {
      const g = glyph(chars[c.index], variants[c.index]);
      const node = S('g', { transform: `translate(${c.x} ${c.y}) scale(${c.size / 100})` }, svg), paths = {};
      if (g.text) S('text', { x: 3, y: 82, 'font-size': 88, 'font-weight': 700, fill: 'currentColor' }, node).textContent = g.text;
      for (const k in g.strokes) paths[k] = S('path', { d: outline(g.strokes[k], g.weight), ...(marks[c.index]?.includes(k) && { class: 'hot' }) }, node);
      for (const k of marks[c.index] ?? []) if (paths[k]) node.append(paths[k]); // 더한 획이 다른 획에 덮이지 않게 맨 위로
      nodes.set(c.index, { node, paths, g });
    }
    return { el, cv, svg, nodes, text, theme, marks, variants };
  }

  /** 새 장면을 origin에서 번지게 하며 보여 준다. */
  async show(step, theme, { origin, marks, variants, effect, slow } = {}) {
    const my = ++this.turn, latest = () => my === this.turn; // 번지는 도중에 다른 장면이 시작되면 뒤처리는 그쪽에 맡긴다
    this.busy = true;
    this.clearHint();
    this.step = step;
    const old = this.layer, next = this.#build(this.texts[step], theme, marks, variants);
    this.layer = next;
    this.back.append(next.el);
    const [w, h] = this.size, [x, y] = origin ?? [w / 2, h / 2];
    if (old && !calm()) {
      const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 4;
      const run = next.el.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: slow ? 900 : 620, easing: 'cubic-bezier(.3,.1,.2,1)' });
      setTimeout(() => { if (latest()) this.paint(theme); }, slow ? 260 : 190);
      setTimeout(() => next.el.querySelector('path.hot')?.animate([{ transform: 'none' }, { transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 460, easing: 'ease-in-out' }), slow ? 420 : 260); // 새 획이 한 번 뛴다
      if (effect) this.#play(effect);
      await run.finished.catch(() => {});
    } else { this.paint(theme); if (effect) this.#play(effect); }
    old?.stop?.();
    if (!latest()) return;
    for (const el of [...this.back.children]) if (el !== next.el) el.remove();
    this.top.replaceChildren();
    this.busy = false;
    this.relayout();
  }

  #play(effect, still) {
    const L = this.layer;
    L.fx = effect;
    const i = this.insets(), text = [Math.min(...this.cells.map((c) => c.y + c.size * 0.1)), Math.max(...this.cells.map((c) => c.y + c.size * 0.92))];
    L.stop = fx(L.cv, effect.kind, { ...effect, theme: THEMES[L.theme], still, rim: [i.top, i.bottom, i.right], text });
  }

  cell(index) { return this.cells.find((c) => c.index === index); }

  // ───────── 긋기

  /** 사람이 한 획을 그을 때까지 기다린다 → 화면 좌표의 점들 */
  stroke() { return new Promise((done) => { this.want = done; }); }
  /** 그리는 대신 고른 획을 넘겨준다. */
  give(value) { const done = this.want; this.want = null; done?.(value); }

  #listen() {
    const { host } = this;
    let id = null, pts = [], path = null;
    const at = (e) => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const stop = () => { id = null; path?.remove(); path = null; sound.brush(0); };
    host.addEventListener('pointerdown', (e) => {
      if (!this.want || id !== null || e.button > 0) return;
      e.preventDefault();
      id = e.pointerId; pts = [at(e)];
      try { host.setPointerCapture(id); } catch { /* 합성 이벤트 */ }
      sound.wake();
      path = S('path', { d: curve(pts), fill: 'none', stroke: HOT, 'stroke-width': this.#nib(pts[0]), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, this.top);
      this.ondraw?.();
    });
    host.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      let far = 0;
      const list = e.getCoalescedEvents?.() ?? [];
      for (const c of list.length ? list : [e]) { const q = at(c), l = pts.at(-1), d = Math.hypot(q[0] - l[0], q[1] - l[1]); if (d > 1.5) { pts.push(q); far += d; } }
      path.setAttribute('d', curve(pts));
      sound.brush(far);
    });
    host.addEventListener('pointerup', (e) => {
      if (e.pointerId !== id) return;
      const done = this.want, w = path.getAttribute('stroke-width');
      this.want = null;
      stop();
      done?.({ points: pts, width: +w });
    });
    host.addEventListener('pointercancel', (e) => { if (e.pointerId === id) stop(); });
    // 획을 긋다가 화면이 끌려가거나 확대되지 않게
    host.addEventListener('touchmove', (e) => { if (id !== null && e.cancelable) e.preventDefault(); }, { passive: false });
  }

  #nib([x, y]) { // 가장 가까운 글자의 획 굵기
    let best = this.cells[0], d = Infinity;
    for (const c of this.cells) { const e = Math.hypot(c.x + c.size / 2 - x, c.y + c.size / 2 - y) / c.size; if (e < d) { d = e; best = c; } }
    return Math.max(6, best ? best.size * 0.1 : 10);
  }

  /** 그은 획 읽기. want가 있으면 정답 쪽으로 너그럽게 읽는다. */
  read(points, want) {
    const ch = [...this.texts[this.step]];
    const glyphs = this.cells.map((c) => ({ ch: ch[c.index], x: c.x, y: c.y, size: c.size, index: c.index }));
    const prefer = want && { index: glyphs.findIndex((g) => g.index === want.index), to: want.to };
    const r = recognize(points, glyphs, prefer);
    if (r.ok) return { ok: true, index: glyphs[r.index].index, m: r.m };
    return { ok: false };
  }

  /** 획이 글자에 붙는다. 나머지 획들은 새 획에 자리를 내준다. */
  async attach({ index, m }, raw, ms = 330) {
    const c = this.cell(index), n = this.layer.nodes.get(index);
    const A = n.g, B = glyph(m.to, m.variants), k = 100 / c.size;
    let from = raw?.points.map(([x, y]) => [(x - c.x) * k, (y - c.y) * k]);
    const goal = B.strokes[m.add];
    if (!from || pathLength(from) < 7) { const o = from ? mid(from) : mid(goal.path), q = mid(goal.path); from = goal.path.map((p) => [o[0] + (p[0] - q[0]) * 0.15, o[1] + (p[1] - q[1]) * 0.15]); }
    else if (from.length > 4) { const r = resample(from, 22), s = r.map((q, i) => (i && i < r.length - 1 ? mid([r[i - 1], q, r[i + 1]]) : q)); from = s; }
    const moves = Object.keys(A.strokes).map((id) => { const to = m.map[id] || id, b = B.strokes[to]; return { to, path: n.paths[id], at: blend(A.strokes[id].path, b.path, b.closed), closed: b.closed }; });
    const ink = S('path', { class: 'hot' }, n.node);
    moves.push({ to: m.add, path: ink, at: blend(from, goal.path, goal.closed), closed: goal.closed, hot: true });
    const w0 = raw ? raw.width * k : B.weight;
    await tween(ms, (t) => {
      for (const v of moves) v.path.setAttribute('d', outline({ path: v.at(t), closed: v.closed }, Math.max(4, lerp(v.hot ? w0 : A.weight, B.weight, Math.min(1, t)))));
    }, ease.back);
    n.paths = Object.fromEntries(moves.map((v) => [v.to, v.path]));
    n.was = { g: A, moves, m };
    n.g = B;
    return this.spot(index, m, c); // 그사이 다른 문장으로 바뀌었어도 처음 자리로 셈한다
  }

  /** 새 획의 화면 위 자리 */
  spot(index, m, c = this.cell(index)) { const q = mid(glyph(m.to, m.variants).strokes[m.add].path); return [c.x + q[0] * c.size / 100, c.y + q[1] * c.size / 100]; }

  /** 붙었던 획이 떨어지고 글자가 되돌아온다. */
  async detach(index) {
    const n = this.layer.nodes.get(index);
    if (!n.was) return; // 그사이 화면 크기가 바뀌어 본래 글자로 새로 그려졌다
    const { g: A, moves, m } = n.was, c = this.cell(index), B = n.g;
    const lost = moves.find((v) => v.hot), k = c.size / 100;
    const px = B.strokes[m.add].path.map(([x, y]) => [c.x + x * k, c.y + y * k]);
    lost.path.remove();
    this.fall(px, B.weight * k, B.strokes[m.add].closed);
    const back = Object.fromEntries(Object.entries(m.map).map(([a, b]) => [b, a]));
    const rest = moves.filter((v) => !v.hot).map((v) => { const id = back[v.to] || v.to; return { id, path: v.path, at: blend(B.strokes[v.to].path, A.strokes[id].path, v.closed), closed: v.closed }; });
    await tween(260, (t) => { for (const v of rest) v.path.setAttribute('d', outline({ path: v.at(t), closed: v.closed }, lerp(B.weight, A.weight, t))); });
    n.paths = Object.fromEntries(rest.map((v) => [v.id, v.path]));
    n.g = A;
  }

  /** 갈 곳 없는 획이 떨어진다. */
  fall(points, width, closed) {
    const d = closed ? curve(points) + 'Z' : points.length > 3 ? curve(points) : 'M' + points.map((q) => q.join(' ')).join('L');
    const el = S('path', { d, fill: 'none', stroke: HOT, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', style: 'transform-box:fill-box;transform-origin:center' }, this.top);
    if (calm()) { setTimeout(() => el.remove(), 300); return; }
    const dir = Math.random() < 0.5 ? -1 : 1, H = this.size[1] - Math.min(...points.map((q) => q[1])) + 80;
    el.animate([
      { transform: 'translate(0,0) rotate(0)', easing: 'cubic-bezier(.2,.8,.4,1)' },
      { transform: `translate(${dir * 6}px,-14px) rotate(${dir * 9}deg)`, offset: 0.22, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${dir * 46}px,${H}px) rotate(${dir * 130}deg)` },
    ], { duration: 820, fill: 'forwards' }).finished.then(() => el.remove(), () => {});
  }

  /** 문장이 고개를 젓는다. */
  shake(index) {
    if (calm()) return;
    this.layer.nodes.get(index).node.parentNode.animate([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340 });
  }

  // ───────── 도움

  /** level 1: 어느 글자인지(글씨본 칸), 2: 어느 획인지(점선으로 두른 빈자리), 3: 칸 없이 빈자리만 */
  hint(level, { index, m }) {
    this.clearHint();
    const draw = () => {
      const c = this.cell(index), k = c.size / 100, [W, H] = this.size;
      const g = S('g', { transform: `translate(${c.x} ${c.y}) scale(${k})`, class: 'fade-in' });
      this.top.prepend(g);
      const line = { fill: 'none', stroke: HOT, 'stroke-width': 2 / k, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
      if (level < 3) { // 화면 밖으로 나가는 변은 안으로 들인다
        const x = Math.max(1, (5 - c.x) / k), y = Math.max(1, (5 - c.y) / k);
        S('rect', { x, y, width: Math.min(99, (W - 5 - c.x) / k) - x, height: Math.min(99, (H - 5 - c.y) / k) - y, rx: 5, ...line }, g);
      }
      if (level === 1) S('path', { d: 'M50 3V97M3 50H97', ...line, 'stroke-width': 1 / k, 'stroke-dasharray': `${4 / k} ${6 / k}`, opacity: 0.6 }, g);
      if (level > 1) {
        const path = m.at[0], w = glyph([...this.texts[this.step]][index]).weight, len = pathLength(path) + 1;
        S('path', { d: outline({ path, closed: m.closed }, w, 0), ...line, fill: HOT, 'fill-opacity': 0.2, 'fill-rule': 'evenodd', 'stroke-dasharray': `${5 / k} ${4.5 / k}` }, g);
        // 빈자리 안을 가는 선이 지나가며 긋는 방향을 보여 준다
        const d = 'M' + path.map((q) => q.map((v) => v.toFixed(2)).join(' ')).join('L') + (m.closed ? 'Z' : '');
        const run = S('path', { d, ...line, 'stroke-width': w * 0.42, 'stroke-dasharray': `${len} ${len + 40}`, 'stroke-dashoffset': calm() ? 0 : len + w }, g);
        if (!calm()) run.animate([{ strokeDashoffset: len + w, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: 0.5 }, { strokeDashoffset: 0, opacity: 1, offset: 0.66 }, { strokeDashoffset: 0, opacity: 0 }], { duration: 1500, iterations: Infinity, easing: 'ease-in-out' });
      }
      this.guide = g;
    };
    draw();
    this.hintAgain = draw;
  }

  clearHint() { this.guide?.remove(); this.guide = null; this.hintAgain = null; }

  /** 정답 획 정보 */
  target(step = this.step) {
    const a = [...this.texts[step]], b = [...this.texts[step + 1]];
    const index = a.findIndex((c, i) => c !== b[i]);
    return { index, to: b[index], m: mutations(a[index]).find((m) => m.to === b[index]) };
  }
}

