// 한 문장을 푸는 흐름. 오늘의 문장·첫 화면·받은 편지가 모두 이 흐름을 쓴다.

import { Stage } from './stage.js';
import { mutations } from './mutate.js';
import { pathLength } from './ink.js';
import { textSVG, esc } from './type.js';
import { THEMES, beforeOf, wait } from './theme.js';
import { store } from './store.js';
import { sound, buzz } from './sound.js';
import { $, say, sheet, icon, showPoster, centerOf } from './ui.js';
import { ALSO } from '../data/also.js';

export let stage;
let flow = 0, floor = 0;
/** 화면이 바뀔 때마다 새 번호를 받는다. 번호가 달라지면 이전 흐름은 스스로 멈춘다. */
export const newFlow = () => { flow++; floor = 0; stage.want = null; stage.ondraw = null; clearTimeout(idle); clearKeys(); stage.clearHint(); return flow; };
export const isLive = (id) => id === flow;

// 옆으로 눕힌 휴대전화에서는 글이 아래가 아니라 오른쪽에 온다(tailwind.config.cjs의 side와 같은 조건)
const beside = () => matchMedia('(orientation: landscape) and (max-height: 460px)').matches;

export function setup() {
  stage = new Stage($('#stage'), {
    insets: () => {
      const top = $('#bar').offsetHeight, roomy = innerWidth >= 640 && innerHeight > 620;
      if (beside()) return { top: top - 4, bottom: 14, right: Math.round(innerWidth * 0.44) };
      return { top: top + (roomy ? 24 : 6), bottom: Math.max(floor, $('#panel').offsetHeight) + (roomy ? 36 : 8) };
    },
    paint: (theme) => {
      const T = THEMES[theme], r = document.documentElement.style;
      r.setProperty('--fg', T.fg); r.setProperty('--bg', T.bg); r.setProperty('--msg', theme === 'ink' ? '#ff6b4d' : '#bd230a'); // 작은 글씨도 잘 읽히는 주홍
      $('meta[name=theme-color]').content = T.bg;
    },
  });
  stage.onrelayout = () => { if (keysOn) showKeys(keysOn); };
}

/** 나중에 나올 글이 더 높다면 처음부터 그만큼 비워 둔다. 글자가 도중에 움직이거나 글과 겹치지 않게. */
export const reserve = (html) => { setPanel(html); floor = $('#panel').offsetHeight; };
export const setPanel = (html) => { $('#panel').innerHTML = `<div class="mx-auto w-full max-w-[720px] animate-rise sm:text-center">${html}</div>`; };
const hush = (text) => { const m = $('#msg'); if (m) { m.textContent = text; m.classList.remove('animate-rise'); void m.offsetWidth; m.classList.add('animate-rise'); } say(text); };

// ───────── 글자를 눌러서 푸는 길 (키보드·화면 낭독기·그리기가 어려운 분)
let keysOn = null;
function clearKeys() { keysOn = null; $('#keys').replaceChildren(); }
function showKeys({ visible, step }) {
  keysOn = { visible, step };
  const ch = [...stage.texts[step]];
  $('#keys').replaceChildren(...stage.cells.filter((c) => mutations(ch[c.index]).length).map((c) => {
    const b = document.createElement('button');
    b.className = `absolute rounded-md ${visible ? 'pointer-events-auto border-2 border-dashed border-hot bg-hot/10 active:bg-hot/30' : 'pointer-events-none'}`;
    b.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.size}px;height:${c.size}px`;
    b.setAttribute('aria-label', `‘${ch[c.index]}’에 획 더하기`);
    b.onclick = () => pickStroke(c.index, ch[c.index]);
    return b;
  }));
}
function pickStroke(index, ch) {
  const opts = [...new Map(mutations(ch).map((m) => [m.to, m])).values()];
  const s = sheet(`<div class="w-[min(92vw,460px)] rounded-xl bg-pale p-5 text-ink"><p class="mb-4 text-[17px] font-bold">‘${ch}’에 어떤 획을 더할까요?</p>
    <div class="grid grid-cols-4 gap-2">${opts.map((m, i) => `<button data-i="${i}" aria-label="${m.to}" class="grid aspect-square place-items-center rounded-lg bg-white p-3 active:scale-95">${textSVG(m.to, { width: 60, marks: { 0: [m.add] }, variants: { 0: m.variants }, cls: 'w-full', label: '' })}</button>`).join('')}</div>
    <button class="pill pill-sm mt-4 w-full bg-ink text-pale" data-close>닫기</button></div>`, { label: '획 고르기' });
  s.el.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { s.close(); stage.give({ pick: { index, m: opts[b.dataset.i] } }); }; });
}

// ───────── 한 문장
let idle;
const wordAt = (text, index) => { const c = [...text]; let a = index, b = index; while (a > 0 && !' |'.includes(c[a - 1])) a--; while (b < c.length - 1 && !' |'.includes(c[b + 1])) b++; return c.slice(a, b + 1).join('').replace(/[?!.,]/g, ''); };

/**
 * p: { before, afters, hints, note, fx, bg } → 푼 기록 { t: 그은 획, h: 받은 도움 }. 도중에 화면을 떠나면 null
 * gentle: 맛보기와 편지에서 이만큼(ms) 손을 놓고 있거나 두 번 틀릴 때마다 도움을 하나씩 저절로 연다.
 */
export async function solve(p, { origin, lead, gentle, tone = 0 } = {}) {
  const my = flow, live = () => my === flow;
  const texts = [p.before, ...p.afters], ladder = p.afters.length > 1;
  const themes = ladder ? (p.bg === 'n' ? ['ink', 'pale'] : ['pale', 'ink']) : [beforeOf(p.bg)];
  let tries = 0, help = 0;

  const clue = (s) => {
    const hint = p.hints?.[s];
    setPanel(`${lead ?? ''}${hint ? `<p class="text-[14px] opacity-70">실마리${ladder ? ` ${s + 1}/2` : ''}</p><p class="mt-0.5 text-[21px] font-bold leading-snug sm:text-[24px]">${esc(hint)}</p>` : ''}
      <p id="msg" class="mt-1 min-h-[24px] text-[15px] font-bold text-[color:var(--msg)]"></p>
      <div class="pointer-events-auto mt-1 flex items-center gap-5 sm:justify-center"><button id="help" class="pill pill-sm bg-fg text-bg">어느 글자일까요?</button><button id="keysBtn" class="min-h-[44px] text-[14px] underline decoration-1 underline-offset-4 opacity-80">골라서 풀기</button></div>`);
  };
  clue(0);
  stage.compose(texts);
  await stage.show(0, themes[0], { origin });
  if (!live()) return null;

  for (let s = 0; s < p.afters.length; s++) {
    if (s) { // 첫 획이 만든 문장을 잠깐 읽을 틈을 준다
      setPanel('<p class="text-[21px] font-bold leading-snug sm:text-[24px]">여기서 한 획 더!</p>'); say(texts[s].replace(/\|/g, ' '));
      await wait(1100);
      if (!live()) return null;
      clue(s);
    }
    const goal = stage.target(s), flat = texts[s].replace(/\|/g, ' ');
    let level = 0, miss = 0, picking = false;
    say(`${flat}. 실마리, ${p.hints?.[s] ?? '한 획이 모자랍니다'}`);
    const more = () => {
      level = Math.min(2, level + 1); help = Math.max(help, level);
      stage.hint(level, goal);
      const b = $('#help'); if (!b) return;
      if (level === 1) { b.textContent = '획도 보여 주세요'; hush(`‘${[...texts[s]][goal.index]}’에 한 획`); }
      else { const had = document.activeElement === b; b.hidden = true; if (had) $('#keysBtn').focus({ preventScroll: true }); hush('점선 안을 따라 그어 보세요'); }
    };
    $('#help').onclick = () => { sound.tick(); more(); };
    $('#keysBtn').onclick = () => { picking = !picking; sound.tick(); showKeys({ visible: picking, step: s }); $('#keysBtn').textContent = picking ? '그어서 풀기' : '골라서 풀기'; if (picking) hush('획을 더할 글자를 누르세요'); };
    showKeys({ visible: false, step: s });
    const wag = () => { const b = $('#help'); if (!b) return; b.classList.remove('animate-nudge'); void b.offsetWidth; b.classList.add('animate-nudge'); };
    const nudge = () => { clearTimeout(idle); idle = setTimeout(() => { if (!live()) return; if (gentle && level < 2) { more(); nudge(); } else wag(); }, gentle || 22000); };
    const coach = () => { // 거듭 틀릴 때. 오늘의 문장에서는 저절로 열지 않고 단추가 있다는 것만 알린다
      if (gentle) { if (miss % 2 === 0 && level < 2) more(); }
      else if (miss === 3 && !level) { wag(); hush('아래 단추가 어느 글자인지 알려 줘요'); }
    };
    stage.ondraw = nudge; nudge();

    let got, raw;
    for (;;) {
      const act = await stage.stroke();
      if (!live()) return null;
      const r = act.pick ? { ok: true, ...act.pick } : stage.read(act.points, goal), right = r.ok && r.index === goal.index && r.m.to === goal.to;
      if (!right && act.points && pathLength(act.points) < 12) { hush('톡 치지 말고, 길게 그어 보세요'); continue; } // 누르는 놀이로 안 것이니 그은 획으로 세지 않는다
      tries++; store.addStroke();
      raw = act.points && act;
      if (right) { got = r; break; }
      miss++;
      if (!r.ok) {
        stage.fall(act.points, act.width); sound.no(); sound.fall(); buzz(8);
        hush(miss > 1 ? '글자 가까이에 또박또박 그어 보세요' : '획이 붙을 자리를 못 찾았어요');
        coach();
        continue;
      }
      // 규칙에는 맞지만 답은 아닌 획: 잠깐 그 말이 되어 보였다가 떨어진다
      stage.clearHint();
      await stage.attach(r, raw, 200);
      if (!live()) return null;
      const c = [...texts[s]]; c[r.index] = r.m.to;
      const word = wordAt(c.join(''), r.index);
      hush(ALSO.has(word) ? `‘${word}’도 말이 되네요. 실마리와는 달라요` : r.index === goal.index ? `‘${word}’? 글자는 맞아요. 다른 획으로!` : `‘${word}’? 아쉽지만 다른 글자예요`);
      sound.no(); buzz([8, 60, 8]); stage.shake(r.index);
      await wait(820);
      if (!live()) return null;
      sound.fall();
      await stage.detach(r.index);
      if (!live()) return null;
      if (level) stage.hint(level, goal);
      coach();
    }
    clearTimeout(idle); clearKeys(); stage.clearHint();
    const spot = await stage.attach(got, raw);
    if (!live()) return null;
    sound.ok(Math.min(4, tone + s)); sound.spread?.(); buzz(16);
    const last = s === p.afters.length - 1, cell = stage.cell(got.index);
    if (last) setPanel('');
    await stage.show(s + 1, last ? p.bg : themes[1], { origin: spot, marks: { [got.index]: [got.m.add] }, variants: { [got.index]: got.m.variants }, slow: last, effect: last && { kind: p.fx, x: spot[0], y: spot[1], size: cell.size, seed: got.m.to.charCodeAt(0) } });
    if (!live()) return null;
  }
  say(p.afters.at(-1).replace(/\|/g, ' ') + '. ' + (p.note || ''));
  return { t: tries, h: help };
}

/** 푼 뒤: 덧말과 다음 단추. 누른 단추의 화면 위치를 돌려준다. */
export function after(p, label, { extra = '' } = {}) {
  setPanel(`<p class="text-[20px] font-bold leading-snug sm:text-[23px]">${esc(p.note)}</p>${extra}
    <div class="pointer-events-auto mt-4 flex items-center gap-2 sm:justify-center"><button id="next" class="pill flex-1 bg-fg text-bg sm:flex-none sm:px-10">${label}</button>
    <button id="keep" class="grid h-[52px] w-[52px] place-items-center rounded-full border-2 border-fg active:scale-95" aria-label="이 문장을 포스터로 저장">${icon.image.replace('<svg', '<svg class="h-6 w-6"')}</button></div>`);
  $('#keep').onclick = () => { sound.tick(); showPoster(posterOf(p)); };
  $('#next').focus({ preventScroll: true });
  return new Promise((done) => { $('#next').onclick = (e) => { sound.tick(); done(centerOf(e.currentTarget)); }; });
}

export const posterOf = (p) => ({ before: p.afters.length > 1 ? p.afters.at(-2) : p.before, after: p.afters.at(-1), note: p.note, kind: p.fx, bg: p.bg, from: p.from });
