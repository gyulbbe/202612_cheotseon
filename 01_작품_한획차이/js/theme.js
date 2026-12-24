// 색: 긋기 전에는 잉크빛 한 색, 긋고 나면 문장마다 다른 색이 번진다. 더한 획은 언제나 주홍.

export const HOT = '#f0381b';
export const THEMES = {
  ink: { bg: '#15171d', fg: '#f3f4f6', tint: '#20232c', deep: '#0d0e12' },
  pale: { bg: '#e6e9ee', fg: '#15171d', tint: '#f4f6f8', deep: '#cfd4dc' },
  y: { bg: '#ffd319', fg: '#15171d', tint: '#ffe36a', deep: '#f2bb00' },
  s: { bg: '#79c8ff', fg: '#10151d', tint: '#a9dcff', deep: '#4db1f5' },
  m: { bg: '#74dfb0', fg: '#101a17', tint: '#a4eecd', deep: '#48c791' },
  l: { bg: '#c3b1ff', fg: '#15121f', tint: '#dacfff', deep: '#a58df6' },
  p: { bg: '#ffb8cf', fg: '#1d1217', tint: '#ffd6e3', deep: '#ff94b6' },
  w: { bg: '#ffffff', fg: '#15171d', tint: '#eef1f5', deep: '#dce1e9' },
  o: { bg: '#ffb876', fg: '#1b130c', tint: '#ffd3a8', deep: '#ff9c44' },
  n: { bg: '#1c2566', fg: '#f6f7ff', tint: '#2a3585', deep: '#121947' },
};
/** 뒤 문장이 밤이면 앞은 밝은 종이, 아니면 앞은 잉크. 그래야 언제나 '뒤집힌다'. */
export const beforeOf = (after) => (after === 'n' ? 'pale' : 'ink');

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
};

/** ms 동안 매 프레임 fn(0..1). 끝나면 resolve. */
export function tween(ms, fn, curve = ease.out) {
  if (calm()) { fn(1); return Promise.resolve(); }
  return new Promise((done) => {
    const t0 = performance.now();
    const tick = (now) => { const t = Math.min(1, Math.max(0, (now - t0) / ms)); fn(curve(t)); if (t < 1) requestAnimationFrame(tick); else done(); };
    requestAnimationFrame(tick);
  });
}

/** 씨앗이 같으면 늘 같은 무늬 */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
