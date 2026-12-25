// 소리: 파일 없이 그때그때 만든다. 맞힐 때마다 가야금처럼 뜯는 다섯 음(평조)이 하나씩 올라간다.

import { store } from './store.js';

let ctx, out, noise, brush;
const NOTES = [196, 220, 261.63, 293.66, 329.63, 392, 440]; // 솔 라 도 레 미 솔 라

function wake() {
  if (!store.sound) return false;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    out = ctx.createDynamicsCompressor();
    const vol = ctx.createGain();
    vol.gain.value = 0.55;
    out.connect(vol).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return true;
}

// 아이폰은 손을 떼거나 누른 순간에만 소리를 켤 수 있다
for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => { if (ctx && ctx.state !== 'running') wake(); }, true);

const strings = new Map();
function string(freq, damp = 0.996) { // 뜯는 현(카플러스-스트롱)
  const key = freq + ':' + damp;
  if (strings.has(key)) return strings.get(key);
  const sr = ctx.sampleRate, n = Math.round(sr / freq), len = Math.floor(sr * 1.9);
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) { last = last * 0.45 + (Math.random() * 2 - 1) * 0.55; ring[i] = last; }
  for (let i = 0, j = 0; i < len; i++) { const k = (j + 1) % n; d[i] = ring[j]; ring[j] = (ring[j] + ring[k]) * 0.5 * damp; j = k; }
  for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000;
  strings.set(key, buf);
  return buf;
}

function pluck(freq, when = 0, gain = 0.5, damp) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + when;
  s.buffer = string(freq, damp);
  s.playbackRate.setValueAtTime(1.012, t);            // 살짝 눌렀다 놓는 농현
  s.playbackRate.exponentialRampToValueAtTime(1, t + 0.09);
  g.gain.value = gain;
  s.connect(g).connect(out);
  s.start(t);
}

function tap(freq, gain, when = 0, len = 0.05) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + when;
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 3;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5, len + 0.02);
}

export const sound = {
  wake,
  /** 종이에 스치는 붓 소리. 빠를수록 커진다. 0이면 멈춤 */
  brush(speed) {
    if (!ctx || !store.sound) return;
    if (!brush && speed) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.8; g.gain.value = 0;
      s.connect(f).connect(g).connect(out); s.start();
      brush = { s, f, g };
    }
    if (!brush) return;
    const t = ctx.currentTime;
    brush.g.gain.setTargetAtTime(speed ? Math.min(0.18, 0.03 + speed * 0.01) : 0, t, speed ? 0.02 : 0.04);
    if (speed) brush.f.frequency.setTargetAtTime(1700 + Math.min(2200, speed * 90), t, 0.03);
    else { brush.s.stop(t + 0.25); brush = null; }
  },
  /** i번째 문장을 맞혔다 */
  ok(i = 0) { if (!wake()) return; const n = NOTES[Math.min(i, 4)]; tap(900, 0.22); pluck(n, 0.02, 0.55); pluck(n * 2, 0.16, 0.28); },
  /** 새 획에서 색이 번진다: 숨처럼 부풀었다 사라지는 바람 */
  spread() {
    if (!wake()) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(2200, t + 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    s.connect(f).connect(g).connect(out);
    s.start(t, 0, 0.9);
  },
  no() { if (!wake()) return; pluck(98, 0, 0.42, 0.97); tap(300, 0.2, 0.02, 0.07); },
  fall() { if (!wake()) return; tap(520, 0.8, 0.62, 0.06); tap(420, 0.4, 0.72, 0.05); },
  /** 다섯 문장을 모두 뒤집었다 */
  all() { if (!wake()) return; [0, 1, 2, 3, 4, 5].forEach((k, i) => pluck(NOTES[k], i * 0.11, 0.42)); [196, 293.66, 392, 587.33].forEach((f, i) => pluck(f, 0.86 + i * 0.035, 0.34)); },
  tick() { if (!wake()) return; tap(1500, 1.8, 0, 0.03); },
};

export const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* 지원하지 않는 기기 */ } };
