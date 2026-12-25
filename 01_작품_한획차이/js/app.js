// 화면 이동과 전체 흐름

import { setup, stage, newFlow, isLive, setPanel, reserve, solve, after, posterOf } from './play.js';
import { store, today, sentencesOf, parse, dateText, toMidnight } from './store.js';
import { PRACTICE } from '../data/sentences.js';
import { mutations } from './mutate.js';
import { isHangul } from './hangul.js';
import { esc } from './type.js';
import { wait } from './theme.js';
import { sound, buzz } from './sound.js';
import { $, say, tally, wordmark, icon, curtain, centerOf, showPoster, toast } from './ui.js';
import { resultPage, bookPage, letterPage, aboutPage, voteStage } from './pages.js';
import { decode, asPuzzle, breakLines } from './letter.js';
import { BASE, BOOTH_URL, VOTE_UNTIL } from './config.js';

// sw.js는 늦게 오는 파일만 옛것으로 내준다. 옛 파일과 섞여도 열리도록, 다른 파일에 새로 만든 이름은 가져다 쓰지 않는다
const voting = () => Date.now() <= VOTE_UNTIL;
const newYear = () => today() >= 6 && today() <= 10; // 12월 30일~1월 3일에는 편지를 새해 편지로 부른다

const page = $('#page');
const isLetter = document.documentElement.dataset.page === 'letter';
let arrive = null; // 다음 화면이 번져 나올 자리
let seed = null, sample = null, backTo = 0, reply = false; // 놀이터에서 편지로 들고 갈 문장 · 미리 볼 편지 · 미리 보기에서 돌아올 자리 · 답장을 쓰러 왔는가

// ───────── 위쪽 줄
function bar({ center = '', home = true, back = false } = {}) {
  const left = back ? `<button id="ret" class="pointer-events-auto flex h-11 items-center gap-0.5 whitespace-nowrap pr-2 text-[15px] font-bold">${icon.back.replace('<svg', '<svg class="h-6 w-6"')}편지로</button>`
    : home ? `<a href="${isLetter ? BASE : '#/'}" class="pointer-events-auto flex h-11 items-center px-2" aria-label="첫 화면으로">${wordmark('h-[21px] w-auto')}</a>` : '';
  if (back) queueMicrotask(() => { $('#ret').onclick = () => { sound.tick(); history.back(); }; });
  $('#bar').innerHTML = `<div class="flex w-[104px]">${left}</div>
    <div class="flex items-center gap-2">${center}</div>
    <div class="flex w-[104px] justify-end"><button id="mute" class="icon-btn pointer-events-auto"></button></div>`;
  const b = $('#mute'), draw = () => { b.innerHTML = store.sound ? icon.sound : icon.mute; b.setAttribute('aria-label', store.sound ? '소리 끄기' : '소리 켜기'); };
  b.onclick = () => { store.sound = !store.sound; draw(); sound.tick(); };
  draw();
}
const showPage = (render) => { page.innerHTML = '<div></div>'; page.hidden = false; $('#hud').hidden = true; page.scrollTop = 0; render(page.firstElementChild); page.focus({ preventScroll: true }); };
const hidePage = () => { page.hidden = true; page.innerHTML = ''; $('#hud').hidden = false; };
const go = (hash, origin) => { arrive = origin ?? null; if (location.hash === hash) route(); else location.hash = hash; };

// ───────── 첫 화면: 제목에 모자란 한 획을 그으면 시작한다
async function title() {
  const my = newFlow(), live = () => isLive(my);
  hidePage(); bar({ home: false });
  // 다시 온 사람에게는 규칙 대신 오늘 할 일을, 놀아 본 사람에게만 투표를 보여 준다
  const now = today(), left = store.day(now).filter((r) => !r).length, back = store.solved() > 0;
  const [head, start] = !back ? ['한 획만 그으면 뜻이 뒤집힙니다.', '그냥 시작하기'] : !left ? ['오늘의 다섯 문장을 다 풀었어요.', '결과 보기'] : left < 5 ? [`오늘 문장이 ${['', '한', '두', '세', '네'][left]} 개 남았어요.`, '이어 풀기'] : [`${now}일째 다섯 문장이 왔어요.`, '풀러 가기'];
  setPanel(`<p class="text-balance text-[21px] font-bold leading-snug sm:text-[25px]">${head}</p>
    <p id="msg" class="mt-1 text-balance text-[16px] leading-snug">${left ? '제목에 빠진 한 획을 그어 시작하세요.' : '제목에 빠진 한 획을 그으면 결과를 다시 보여 드려요.'}</p>
    <div class="pointer-events-auto mt-2 flex flex-wrap items-center gap-x-[clamp(10px,3.3vw,20px)] text-[15px] font-bold sm:justify-center side:gap-x-2.5 side:text-[14px]">
      <button id="skip" class="min-h-[44px] underline underline-offset-4">${start}</button><a class="flex min-h-[44px] items-center" href="#/book">문장첩</a><a class="flex min-h-[44px] items-center" href="#/letter">${newYear() ? '새해 편지' : '편지'}</a><a class="flex min-h-[44px] items-center" href="#/free">놀이터</a><a class="flex min-h-[44px] items-center" href="#/about">소개</a>${back && voting() ? `<a class="flex min-h-[44px] items-center" href="${BOOTH_URL}" target="_blank" rel="noopener">투표</a>` : ''}</div>`);
  stage.compose(['한 획|자이', '한 획|차이'], { maxWidth: 860 });
  await stage.show(0, 'ink', { origin: arrive }); arrive = null;
  if (!live()) return;
  const goal = stage.target(0), next = (o) => go(store.done(today()) ? `#/day/${today()}/end` : '#/play', o);
  stage.hint(3, goal);
  $('#skip').onclick = (e) => { sound.tick(); next(centerOf(e.currentTarget)); };
  for (;;) {
    const s = await stage.stroke(); if (!live()) return;
    store.addStroke();
    const r = stage.read(s.points, goal);
    if (!r.ok || r.index !== goal.index || r.m.to !== goal.to) { stage.fall(s.points, s.width); sound.no(); sound.fall(); $('#msg').textContent = '‘ㅈ’ 꼭대기, 점선 안에 그어 보세요.'; continue; }
    stage.clearHint();
    const spot = await stage.attach(r, s); if (!live()) return;
    sound.ok(0); sound.spread?.(); buzz(16);
    setPanel(`<p class="text-[21px] font-bold leading-snug sm:text-[25px]">바로 그 한 획입니다.</p><p class="mt-1 text-[16px]">${store.done(today()) ? '오늘의 다섯 문장은 다 풀었어요.' : `${dateText(today())}의 다섯 문장을 펼칩니다.`}</p>`);
    await stage.show(1, 'y', { origin: spot, marks: { [r.index]: [r.m.add] }, variants: { [r.index]: r.m.variants }, slow: true, effect: { kind: 'ray', x: spot[0], y: spot[1], size: 160 } });
    await wait(1100);
    if (live()) next(spot);
    return;
  }
}

// ───────── 하루의 다섯 문장
async function play(day, { ahead = true } = {}) {
  const my = newFlow(), live = () => isLive(my), list = sentencesOf(day);
  hidePage();
  if (!store.practiced && ahead) { // 처음 온 사람에게는 맛보기 한 문장
    bar({ center: '<span class="text-[15px] font-bold">맛보기</span>' });
    const p = parse(PRACTICE);
    const rec = await solve(p, { origin: arrive, gentle: 6500, lead: '<p class="mb-2 text-balance text-[16px] font-bold leading-snug">한 획만 더해 실마리에 맞는 말로 바꿔 보세요.</p>' });
    if (!rec) return;
    store.practiced = true;
    arrive = await after(p, '이제 오늘의 다섯 문장으로');
    if (!live()) return;
  }
  const label = day === today() ? `${day}일째` : `${day}일째 문장`;
  for (let i = store.day(day).findIndex((r) => !r); i >= 0 && i < 5; i = store.day(day).findIndex((r) => !r)) {
    bar({ center: `${tally(store.day(day), { cls: 'h-8 w-8' })}<span class="text-[15px] font-bold">${label}</span>` });
    const p = list[i], rec = await solve(p, { origin: arrive, tone: i });
    if (!rec) return;
    store.solve(day, i, rec);
    const last = store.done(day);
    bar({ center: `${tally(store.day(day), { cls: 'h-8 w-8', draw: 1 })}<span class="text-[15px] font-bold">${label}</span>` });
    arrive = await after(p, last ? '결과 보기' : '다음 문장');
    if (!live()) return;
  }
  location.replace(`#/day/${day}/end`); // 뒤로 가기가 다 푼 문장으로 돌아와 헛돌지 않게 자리를 바꿔 넣는다. 번져 나올 자리(arrive)는 finish가 쓴다
}
async function finish(day) {
  const my = newFlow(), live = () => isLive(my), o = arrive; arrive = null;
  const open = () => { if (live()) showPage((root) => resultPage(root, day, live)); };
  if (o) { sound.all(); await curtain('y', o, open); } else open();
}

// ───────── 놀이터: 아무 말이나 적고 획을 긋는다
async function free() {
  const my = newFlow(), live = () => isLive(my);
  hidePage(); bar();
  const idea = ['할머니의|빗', '논밭에|달이 떴다', '우리|사이', '오늘도|소심하게', '이사 간|고양이', '너의|이름은'], colors = 'ysmlpow';
  let text = idea[Math.floor(Math.random() * idea.length)], past = [], turn = 0;
  const keep = (o = {}) => { stage.compose([text]); return stage.show(0, 'ink', o); };
  setPanel(`<form id="write" class="pointer-events-auto flex gap-2 sm:mx-auto sm:max-w-[520px]"><label class="flex-1"><span class="sr-only">획을 그을 문장</span><input id="words" maxlength="20" autocomplete="off" enterkeyhint="done" class="h-[52px] w-full rounded-full border-2 border-fg bg-transparent px-5 text-[17px] font-bold text-fg"></label><button class="pill bg-fg text-bg">적기</button></form>
    <p id="msg" class="mt-2 min-h-[24px] text-[15px] font-bold">아무 말이나 적고, 마음껏 획을 그어 보세요.</p>
    <div class="pointer-events-auto mt-1 flex flex-wrap gap-2 sm:justify-center"><button id="undo" class="pill pill-sm border-2 border-fg" disabled>${icon.undo.replace('<svg', '<svg class="h-5 w-5"')}되돌리기</button><button id="shot" class="pill pill-sm border-2 border-fg" disabled>포스터</button><button id="mail" class="pill pill-sm border-2 border-fg">편지로</button></div>`);
  $('#words').value = text.replace(/\|/g, ' ');
  const sync = () => { $('#undo').disabled = $('#shot').disabled = !past.length; };
  let redo; // 도구로 문장이 바뀌면 기다리던 획을 새로 받는다
  const reset = async (t, o) => { text = t; past = []; await keep({ origin: o }); sync(); redo?.(); };
  $('#write').onsubmit = (e) => { e.preventDefault(); const t = breakLines($('#words').value); $('#words').blur(); if (![...t].some(isHangul)) { $('#msg').textContent = '한글을 한 글자 이상 적어 주세요.'; return; } setTimeout(() => reset(t, centerOf($('#write'))), 60); };
  $('#undo').onclick = async (e) => { const o = centerOf(e.currentTarget), b = past.pop(); if (!b) return; text = b.text; sound.tick(); await keep({ origin: o }); sync(); redo?.(); };
  $('#shot').onclick = () => { const b = past.at(-1); if (b) showPoster({ before: b.text, after: text, note: '', kind: 'ray', bg: b.bg }); };
  $('#mail').onclick = () => { seed = text; go('#/letter'); };
  await keep({ origin: arrive }); arrive = null;
  while (live()) {
    const s = await new Promise((done) => { redo = () => done(null); stage.stroke().then(done); });
    if (!live()) return; if (!s) continue;
    store.addStroke();
    const r = stage.read(s.points);
    if (!r.ok) { stage.fall(s.points, s.width); sound.no(); sound.fall(); continue; }
    const was = text, spot = await stage.attach(r, s); if (!live()) return;
    if (was !== text) continue; // 획이 붙는 사이에 되돌리기를 눌렀다
    const c = [...text], from = c[r.index]; c[r.index] = r.m.to;
    const bg = colors[turn++ % colors.length];
    past.push({ text, bg }); text = c.join('');
    sound.ok(past.length - 1); sound.spread?.(); buzz(12);
    stage.compose([text]);
    await stage.show(0, bg, { origin: spot, marks: { [r.index]: [r.m.add] }, variants: { [r.index]: r.m.variants }, effect: { kind: 'dot', x: spot[0], y: spot[1], size: 120 } });
    if (!live()) return;
    $('#msg').textContent = `‘${from}’에 한 획을 더해 ‘${r.m.to}’. 여기서 갈 수 있는 글자는 ${new Set(mutations(r.m.to).map((m) => m.to)).size}개.`;
    say($('#msg').textContent); sync();
  }
}

// ───────── 받은 편지
async function readLetter(letter, { preview } = {}) {
  const my = newFlow(), live = () => isLive(my), p = asPuzzle(letter), { from } = letter, msg = letter.msg || (from ? '' : '한 획이 채워졌습니다.');
  hidePage(); bar({ back: preview, center: preview ? '<span class="text-[15px] font-bold">미리 보기</span>' : '' });
  const done = `<p class="font-sys font-bold leading-snug [overflow-wrap:anywhere] ${msg.length > 44 ? 'text-[17px]' : 'text-[19px] sm:text-[22px]'}">${esc(msg)}${from ? `<span class="mt-1 block text-[16px]">${esc(from)}</span>` : ''}</p>
    <div class="pointer-events-auto mt-4 flex items-center gap-2 sm:justify-center side:gap-1.5">${preview ? '<button id="done" class="pill bg-fg text-bg side:flex-1 side:px-2 side:text-[15px]">편지로 돌아가기</button>' : `<a class="pill flex-1 whitespace-nowrap bg-fg px-3 text-bg sm:flex-none sm:px-6 side:flex-1 side:px-1.5 side:text-[14px]" href="${BASE}#/letter/re">답장 쓰기</a><a class="pill flex-1 whitespace-nowrap border-2 border-fg px-3 sm:flex-none sm:px-6 side:flex-1 side:px-1.5 side:text-[14px]" href="${BASE}#/play">오늘의 문장</a>`}
    <button id="keep" class="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full border-2 border-fg side:h-11 side:w-11" aria-label="편지를 포스터로 저장">${icon.image.replace('<svg', '<svg class="h-6 w-6"')}</button></div>`;
  reserve(done);
  const rec = await solve(p, { origin: arrive, tone: 2, gentle: 9000, lead: `<p class="text-[20px] font-bold leading-snug [overflow-wrap:anywhere] sm:text-[23px]">${from ? `<span class="font-sys">${esc(from)}</span>의 편지에` : '당신에게 온 편지에'}<br>획 하나가 빠졌어요.</p><p class="mt-1 text-balance text-[16px] leading-snug">글자 위에 ${matchMedia('(pointer: fine)').matches ? '' : '손가락으로 '}한&nbsp;획을 그어 완성해 주세요.</p>` });
  arrive = null;
  if (!rec) return;
  setPanel(done);
  $('#keep').onclick = () => showPoster(posterOf(p), '한획편지');
  if (preview) $('#done').onclick = () => { sound.tick(); history.back(); };
}
function write() {
  newFlow();
  const y = backTo, words = seed, re = reply; backTo = 0; seed = null; reply = false;
  showPage((root) => letterPage(root, { seed: words, reply: re, preview: (l, btn) => { sample = l; backTo = page.scrollTop; go('#/letter/see', centerOf(btn)); } }));
  if (y) page.scrollTop = y;
}

// ───────── 길 찾기
function route() {
  if (!$('#sheet').hidden) { $('#sheet').hidden = true; $('#sheet').innerHTML = ''; }
  if (isLetter) { const l = decode(location.hash.slice(1)); if (l) return readLetter(l); return lost(); }
  const [, name = '', a, b] = location.hash.split('/'), n = Math.floor(+a), now = today();
  document.title = `${{ book: '문장첩 — ', letter: '한 획 편지 — ', free: '놀이터 — ', about: '소개 — ' }[name] ?? ''}한 획 차이`;
  if (name === 'play') return store.done(now) ? finish(now) : play(now);
  if (name === 'day' && n >= 1 && n <= now) return store.done(n) ? finish(n) : b === 'end' ? go(`#/day/${n}`) : play(n, { ahead: !store.practiced });
  if (name === 'book') { newFlow(); return showPage(bookPage); }
  if (name === 'letter' && a === 're') { reply = true; return location.replace('#/letter'); }
  if (name === 'letter') return a !== 'see' ? write() : sample ? readLetter(sample, { preview: true }) : location.replace('#/letter');
  if (name === 'free') return free();
  if (name === 'about') { const my = newFlow(); showPage(aboutPage); return voteStage(() => isLive(my)); }
  return title();
}
async function lost() { // 주소가 잘린 편지
  newFlow(); hidePage(); bar();
  setPanel(`<p class="text-[20px] font-bold leading-snug">편지 주소가 중간에 잘린 것 같아요.</p><p class="mt-1 text-[16px]">보낸 사람에게 주소를 다시 받아 주세요.</p><div class="pointer-events-auto mt-4 flex gap-2 sm:justify-center"><a class="pill bg-fg text-bg" href="${BASE}#/">오늘의 문장 풀기</a></div>`);
  stage.compose(['빈|편지']);
  await stage.show(0, 'pale');
}

setup();
addEventListener('hashchange', route);
// 자정이 지나 돌아오면 새 문장을 알린다
let opened = today();
const newDay = () => {
  if (today() === opened) return;
  opened = today();
  if (isLetter) return;
  toast('자정이 지나 새 문장이 왔어요.', 4000);
  if (/^(#\/?)?$/.test(location.hash)) route();
};
const nightly = () => { newDay(); setTimeout(nightly, toMidnight() + 400); };
nightly();
addEventListener('visibilitychange', () => { if (!document.hidden) newDay(); });
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register(BASE + 'sw.js').catch(() => {});
