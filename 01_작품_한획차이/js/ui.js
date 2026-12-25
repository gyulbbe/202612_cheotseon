// 화면 곳곳에서 쓰는 부품: 아이콘, 正 자 표시, 알림, 공유, 포스터 보기

import { textSVG, esc } from './type.js';
import { outline } from './ink.js';
import { THEMES, calm, wait } from './theme.js';
import { poster } from './poster.js';
import { sound } from './sound.js';

export const $ = (s, root = document) => root.querySelector(s);
export const say = (text) => { const l = $('#live'); l.textContent = ''; setTimeout(() => { l.textContent = text; }, 60); };

const I = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const icon = {
  sound: I('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
  mute: I('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
  close: I('<path d="M6 6l12 12M18 6 6 18"/>'),
  back: I('<path d="M15 5l-7 7 7 7"/>'),
  next: I('<path d="M9 5l7 7-7 7"/>'),
  image: I('<path d="M12 4v10m0 0 4-4m-4 4-4-4M5 19h14"/>'),
  share: I('<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6"/>'),
  undo: I('<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5 5 0 0 1 0 10H9"/>'),
  out: I('<path d="M8 16 17 7M10 7h7v7"/>'),
  hand: I('<path d="M4 20c3-6 7-11 15-16-2 8-7 12-13 13"/>'),
};

// 초점 테두리는 키보드로 움직일 때만 보인다
addEventListener('keydown', (e) => { if (/^(Tab|Enter|Arrow| )/.test(e.key)) document.documentElement.dataset.keys = ''; }, true);
addEventListener('pointerdown', () => { delete document.documentElement.dataset.keys; }, true);

// ── 正: 문장 하나에 한 획씩, 다섯이면 한 글자. 세로획은 빨간 바닥 획 밖으로 비치지 않게 조금 짧다
const JEONG = [[[16, 16], [84, 16]], [[53, 16], [53, 82]], [[53, 49], [81, 49]], [[27, 46], [27, 82]], [[9, 84], [91, 84]]];
export function tally(done, { cls = '', draw = 0, delay = 0 } = {}) {
  const d = JEONG.map((p) => outline({ path: p }, 11.5));
  const n = typeof done === 'number' ? done : done.filter(Boolean).length;
  const on = (i) => (typeof done === 'number' ? i < done : done[i]);
  return `<svg class="ink ${cls}" viewBox="2 7 96 87" role="img" aria-label="다섯 문장 가운데 ${n}문장을 풀었어요"><g opacity=".2">${d.map((q) => `<path d="${q}"/>`).join('')}</g>${d.map((q, i) => (on(i) ? `<path d="${q}" class="${n === 5 && i === 4 ? 'hot ' : ''}${draw && i >= n - draw ? (i === 1 || i === 3 ? 'animate-inkdown' : 'animate-ink') : ''}" style="animation-delay:${delay + Math.max(0, i - (n - draw)) * 210}ms"/>` : '')).join('')}</svg>`;
}

export const wordmark = (cls = '') => textSVG('한 획 차이', { width: 300, marks: { 4: ['cho.k'] }, cls, label: '한 획 차이' });

// ── 알림 한 줄
let toastTimer;
export function toast(text, ms = 2400) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  t.classList.remove('animate-rise'); void t.offsetWidth; t.classList.add('animate-rise');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

// ── 번지는 막: 화면을 통째로 바꿀 때
export async function curtain(theme, origin, swap) {
  const el = $('#curtain'), w = innerWidth, h = innerHeight, [x, y] = origin ?? [w / 2, h];
  if (calm()) { swap(); return; }
  el.hidden = false; el.style.background = THEMES[theme].bg;
  const R = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 4;
  await el.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished.catch(() => {});
  swap();
  await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 }).finished.catch(() => {});
  el.getAnimations().forEach((a) => a.cancel());
  el.hidden = true;
}
export const centerOf = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

// ── 공유
const touch = () => matchMedia('(pointer: coarse)').matches;
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방법으로 */ }
  const t = Object.assign(document.createElement('textarea'), { value: text });
  t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* 무시 */ }
  t.remove(); return ok;
}
export async function shareText(text, url, copied = '복사했어요. 붙여 넣어 보내세요.') {
  if (navigator.share && touch()) {
    try { await navigator.share({ text: text ? text + '\n' + url : url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  toast((await copy(text ? text + '\n' + url : url)) ? copied : '복사하지 못했어요. 주소창의 주소를 보내 주세요.');
}

// ── 겹쳐 뜨는 창. 닫으면 원래 자리로 초점을 돌려준다.
export function sheet(html, { cls = '', label = '' } = {}) {
  const el = $('#sheet'), from = document.activeElement;
  el.innerHTML = `<div class="absolute inset-0 bg-ink/95" data-close></div><div role="dialog" aria-modal="true" aria-label="${esc(label)}" class="relative animate-rise ${cls}">${html}</div>`;
  el.hidden = false;
  const key = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') { const f = [...el.querySelectorAll('button,a[href],input,textarea')].filter((x) => !x.disabled); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
  };
  const close = () => { el.hidden = true; el.innerHTML = ''; removeEventListener('keydown', key, true); from?.focus?.({ preventScroll: true }); };
  addEventListener('keydown', key, true);
  el.onclick = (e) => { if (e.target.closest('[data-close]')) close(); };
  $('button', el)?.focus({ preventScroll: true });
  return { el, close };
}

/** 포스터를 만들어 크게 보여 주고, 저장하거나 보낸다. */
export async function showPoster(p, name = '한획차이') {
  const s = sheet(`<div class="flex max-h-[100dvh] flex-col items-center gap-4 p-5 text-pale">
    <div class="grid place-items-center overflow-hidden rounded-md bg-ink" style="width:min(86vw,calc((100dvh - 150px)*.8),480px);aspect-ratio:4/5"><p class="animate-fade text-[15px]">포스터를 그리는 중…</p></div>
    <div class="flex flex-wrap justify-center gap-2"><button class="pill pill-sm bg-pale text-ink" data-act="share" disabled>${icon.share.replace('<svg', '<svg class="h-5 w-5"')}보내기</button><a class="pill pill-sm bg-pale/15 text-pale" data-act="save">${icon.image.replace('<svg', '<svg class="h-5 w-5"')}저장</a><button class="pill pill-sm bg-pale/15 text-pale" data-close>닫기</button></div>
    <p class="text-[14px] text-pale/70">저장이 안 되면 그림을 길게 누르세요.</p></div>`, { label: '포스터' });
  await wait(60);
  const canvas = await poster(p);
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  if (s.el.hidden || !blob) return;
  const url = URL.createObjectURL(blob), file = new File([blob], `${name}.png`, { type: 'image/png' });
  const img = Object.assign(new Image(), { src: url, alt: p.after.replace(/\|/g, ' '), className: 'h-full w-full animate-fade' });
  $('.grid', s.el).replaceChildren(img);
  Object.assign($('[data-act=save]', s.el), { href: url, download: file.name });
  const b = $('[data-act=share]', s.el);
  b.disabled = false;
  b.onclick = async () => {
    sound.tick();
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* 취소 */ } return; }
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); toast('그림을 복사했어요. 붙여 넣어 보내세요.'); } catch { toast('이 브라우저에서는 그림을 길게 눌러 보내 주세요.'); }
  };
}
