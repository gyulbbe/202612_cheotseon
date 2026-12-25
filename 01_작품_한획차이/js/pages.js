// 글이 있는 화면들: 하루 결과, 문장첩, 편지 쓰기, 소개

import { Stage } from './stage.js';
import { textSVG, esc } from './type.js';
import { THEMES } from './theme.js';
import { mutations } from './mutate.js';
import { markOf } from './poster.js';
import { store, today, sentencesOf, dateText, toMidnight } from './store.js';
import { BASE, BOOTH_URL, VOTE_UNTIL, REPO_URL } from './config.js';
import { $, tally, icon, shareText, showPoster, wordmark } from './ui.js';
import { posterOf } from './play.js';
import { sound } from './sound.js';
import { composer } from './letter.js';

const pick = (n) => ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'][n] ?? String(n);
const band = (cls, html, extra = '') => `<section class="px-6 py-12 sm:px-12 sm:py-16 ${cls}" ${extra}><div class="mx-auto max-w-[1040px]">${html}</div></section>`;
const topbar = (cls = 'text-ink') => `<div class="mx-auto flex h-16 max-w-[1040px] items-center justify-between ${cls}"><a href="#/" class="-ml-2 flex h-11 items-center px-2" aria-label="첫 화면으로">${wordmark('h-[22px] w-auto')}</a><a href="#/book" class="flex h-11 items-center text-[15px] font-bold">문장첩</a></div>`;
const heading = (text, cls = '', opt = {}) => `<h1 class="${cls}">${textSVG(text, { width: 520, ...opt, cls: 'w-full' })}</h1>`;

// ───────── 작은 포스터 한 장
export function card(p, cls = '', { note = true } = {}) {
  const q = posterOf(p), m = markOf(q.before, q.after), T = THEMES[p.bg];
  return `<span class="flex flex-col justify-between overflow-hidden ${cls}" style="background:${T.bg};color:${T.fg}"><span class="grid min-h-0 flex-1 grid-rows-1 place-items-center">${textSVG(q.after, { width: 200, height: note ? 184 : 240, marks: m.marks, variants: m.variants, cls: 'max-h-full w-full' })}</span>${note ? `<span class="mt-3 text-left text-[14px] font-bold leading-snug">${esc(p.note)}</span>` : ''}</span>`;
}

// ───────── 투표 안내: 이 단추도 한 획을 그어야 눌린다
const voting = () => Date.now() <= VOTE_UNTIL;
const newYear = () => today() >= 6 && today() <= 10; // 12월 30일~1월 3일에는 편지를 새해 편지로 부른다
const voteBand = (cls = 'bg-ink text-pale') => (!voting() ? '' : band(cls, `
  <div class="grid items-center gap-8 lg:grid-cols-2"><div><h2 class="text-[26px] font-bold leading-tight sm:text-[32px]">재미있었다면<br>한 획만 더 그어 주세요</h2>
  <p class="mt-3 text-[17px] leading-relaxed">이 게임은 ‘첫선’ 제1회 AI 등단전에 나왔습니다. 방문자 투표는 1월 31일까지, 로그인 없이 하루 한 표씩 할 수 있어요.</p>
  <a href="${BOOTH_URL}" target="_blank" rel="noopener" class="mt-3 inline-flex min-h-[44px] items-center gap-1 text-[16px] font-bold underline underline-offset-4">바로 투표하러 가기</a></div>
  <div class="relative h-[240px] touch-none select-none overflow-hidden rounded-xl sm:h-[300px]"><div id="vote" class="absolute inset-0"></div>
  <p id="voteTip" class="pointer-events-none absolute inset-x-0 bottom-6 text-center text-[16px] font-bold text-ink">빠진 한 획을 그어 ‘투표’를 완성하세요</p>
  <a id="voteGo" hidden href="${BOOTH_URL}" target="_blank" rel="noopener" class="pill pill-sm absolute inset-x-6 bottom-4 z-10 animate-rise bg-ink text-pale">투표하러 가기 ${icon.out.replace('<svg', '<svg class="h-5 w-5"')}</a></div></div>`));

async function voteStage(live) {
  const host = $('#vote'); if (!host) return;
  await new Promise((r) => requestAnimationFrame(r));
  const st = new Stage(host, { insets: () => ({ top: 24, bottom: 78 }), paint() {} });
  st.compose(['두표', '투표'], { maxWidth: 420 });
  await st.show(0, 'pale');
  const goal = st.target(0);
  st.hint(3, goal);
  for (;;) {
    const s = await st.stroke(); if (!live()) return;
    const r = st.read(s.points, goal);
    if (!r.ok || r.m.to !== goal.to) { st.fall(s.points, s.width); sound.no(); continue; }
    st.clearHint();
    const spot = await st.attach(r, s); sound.ok(4);
    await st.show(1, 'y', { origin: spot, marks: { [r.index]: [r.m.add] }, variants: { [r.index]: r.m.variants }, effect: { kind: 'ray', x: spot[0], y: spot[1], size: 120 } });
    const go = $('#voteGo'); if (go) { go.hidden = false; $('#voteTip').hidden = true; }
    return;
  }
}

// ───────── 하루 결과
export function resultPage(root, day, live) {
  const recs = store.day(day), list = sentencesOf(day), now = today(), need = (i) => list[i].afters.length;
  const strokes = recs.reduce((s, r) => s + r.t, 0), clean = recs.filter((r, i) => r.t === need(i) && !r.h).length, helped = recs.filter((r) => r.h).length;
  const streak = store.streak(now);
  const vote = voting(), mail = newYear() ? '새해 편지 쓰기' : '편지 쓰기';
  const left = Array.from({ length: now - 1 }, (_, i) => i + 1).some((n) => !store.done(n)); // 지난 날 가운데 덜 푼 날이 있는가
  const line = clean === 5 ? '모두 한 번에 그었어요.' : [clean && `${pick(clean)} 문장은 한 번에 그었고`, helped ? `${pick(helped)} 문장은 도움을 받았어요.` : '도움은 받지 않았어요.'].filter(Boolean).join(', ');
  root.className = 'text-ink';
  root.innerHTML = band('bg-sun !pt-0', `${topbar()}
    <div class="grid items-center gap-8 pt-4 sm:grid-cols-[minmax(0,300px)_1fr] sm:gap-14 sm:pt-10 side:grid-cols-[180px_1fr] side:items-start side:gap-8 side:pt-0">
      ${tally(5, { cls: 'w-[62vw] max-w-[300px] side:max-w-[180px]', draw: 5, delay: 250 })}
      <div><p class="text-[16px]">${day}일째, ${dateText(day)}</p>
      <h1 class="mt-1 text-[34px] font-bold leading-[1.15] sm:text-[48px] side:text-[30px]">다섯 문장을<br>${pick(strokes)} 획에 뒤집었어요</h1>
      <p class="mt-3 text-[17px]">${line}${day === now && streak > 1 ? ` 오늘로 ${streak}일을 이어 왔어요.` : ''}</p>
      <div class="mt-6 flex flex-wrap gap-2 side:mt-3">${vote ? `<a href="${BOOTH_URL}" target="_blank" rel="noopener" class="pill whitespace-nowrap bg-ink text-pale">투표하기${icon.out.replace('<svg', '<svg class="h-5 w-5"')}</a>` : ''}<button id="brag" class="pill whitespace-nowrap ${vote ? 'border-2 border-ink' : 'bg-ink text-pale'}">${icon.share.replace('<svg', '<svg class="h-5 w-5"')}결과 보내기</button></div>
      ${vote ? '<p class="mt-2 text-[15px]">투표는 로그인 없이, 하루 한 표씩 할 수 있어요.</p>' : ''}
      <p class="mt-2 flex flex-wrap gap-x-5 text-[16px] font-bold">${left ? '<a href="#/book" class="flex min-h-[44px] items-center underline underline-offset-4">지난 문장 풀기</a>' : ''}<a href="#/letter" class="flex min-h-[44px] items-center underline underline-offset-4">${mail}</a></p></div></div>`)
    + band('bg-ink text-pale !px-0', `<h2 class="px-6 text-[24px] font-bold sm:px-12 lg:px-0">${day === now ? '오늘' : `${day}일째에`} 뒤집은 문장</h2><p class="mt-1 px-6 text-[16px] text-pale/75 sm:px-12 lg:px-0">누르면 포스터로 저장할 수 있어요. 글꼴이 아니라 획으로 그린 글자예요. <a href="#/about" class="whitespace-nowrap py-3 font-bold text-pale underline underline-offset-4">한 획의 원리</a></p>
      <div class="mt-5 flex snap-x snap-mandatory scroll-px-6 gap-3 sm:scroll-px-12 overflow-x-auto px-6 pb-3 sm:px-12 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">${list.map((p, i) => `<button data-poster="${i}" class="block w-[58vw] max-w-[230px] shrink-0 snap-start transition-transform active:scale-95 lg:w-auto">${card(p, 'aspect-[4/5] rounded-lg p-4')}</button>`).join('')}</div>`)
    + voteBand('bg-white text-ink')
    + band('bg-pink', `<div class="grid items-center gap-8 sm:grid-cols-2"><div>${textSVG('획 하나|빠진|편지', { width: 420, height: 330, cls: 'w-full max-w-[420px]' })}</div>
      <div><h2 class="text-[26px] font-bold leading-tight sm:text-[32px]">${newYear() ? '새해 인사,<br>한 획 빼고 보내 보세요' : '마지막 한 획은<br>받는 사람이 긋습니다'}</h2><p class="mt-3 text-[17px] leading-relaxed">“새해에는 항복하세요”라고 보내면, 받은 사람이 한 획을 그어 <span class="whitespace-nowrap">“행복하세요”로</span> 완성합니다.</p><a href="#/letter" class="pill mt-5 bg-ink text-pale">${mail}</a></div></div>`)
    + band('bg-pale', `<div class="flex flex-wrap items-end justify-between gap-6"><div id="next5"><p class="text-[16px]">다음 다섯 문장까지</p><p id="clock" class="text-[44px] font-bold leading-none tabular-nums sm:text-[60px]"></p></div><nav class="flex flex-wrap gap-x-6 gap-y-1 text-[16px] font-bold"><a class="flex min-h-[44px] items-center" href="#/book">문장첩</a><a class="flex min-h-[44px] items-center" href="#/free">놀이터</a><a class="flex min-h-[44px] items-center" href="#/about">소개 · AI가 한 일</a></nav></div>`);
  $('#brag').onclick = () => {
    const dots = recs.map((r, i) => (r.h ? '⚪' : r.t === need(i) ? '🟡' : '🟠')).join('');
    shareText(`한 획 차이 ${day}일째 ${dots} ${pick(strokes)} 획\n“${list[0].before.replace(/\|/g, ' ')}”\n여기에 한 획만 그으면 뜻이 뒤집혀요. 어디일까요?`, `${BASE}#/day/${day}`, '결과를 복사했어요. 붙여 넣어 자랑하세요.');
  };
  root.onclick = (e) => { const b = e.target.closest('[data-poster]'); if (b) { sound.tick(); showPoster(posterOf(list[b.dataset.poster])); } };
  const clock = () => { if (!live()) return; const el = $('#clock'); if (!el) return; if (today() !== now) { $('#next5').innerHTML = '<p class="text-[24px] font-bold">새 문장이 왔어요</p><a href="#/play" class="pill mt-3 bg-ink text-pale">풀러 가기</a>'; return; } const s = Math.max(0, Math.floor(toMidnight() / 1000)); el.textContent = [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':'); setTimeout(clock, 1000); };
  clock();
  voteStage(live);
}

// ───────── 문장첩
export function bookPage(root) {
  const now = today(), solved = store.solved(), streak = store.streak(now);
  root.className = 'text-ink';
  const days = Array.from({ length: now }, (_, i) => now - i);
  root.innerHTML = band('bg-mint !pt-0', `${topbar()}<div class="pt-4 sm:pt-10">${heading('문장첩', 'max-w-[440px]')}
      <p class="mt-6 text-[19px] font-bold sm:text-[22px]">${solved ? `문장 ${solved}개를 뒤집었고, 지금까지 ${store.strokes}획을 그었어요.${streak > 1 ? ` ${streak}일째 이어지고 있어요.` : ''}` : '아직 비어 있어요. 아래에서 아무 날이나 골라 시작하세요.'}</p></div>`)
    + band('bg-pale', '<div id="days" class="grid gap-9 lg:grid-cols-2 lg:gap-x-12"></div><div id="more" class="h-px"></div>');
  const one = (n) => {
    const recs = store.day(n), list = sentencesOf(n), k = recs.filter(Boolean).length;
    return `<section aria-label="${n}일째"><div class="flex items-center justify-between gap-3"><div class="flex items-center gap-3">${tally(recs, { cls: 'h-9 w-9' })}<div><h2 class="text-[18px] font-bold leading-tight">${n === now ? '오늘' : `${n}일째`}</h2><p class="text-[14px]">${dateText(n)}</p></div></div>
      <a href="#/day/${n}" class="pill pill-sm ${k === 5 ? 'border-2 border-ink' : 'bg-ink text-pale'}">${k === 5 ? '결과' : k ? '이어 풀기' : '풀기'}</a></div>
      <div class="mt-3 grid grid-cols-5 gap-1.5">${list.map((p, i) => (recs[i] ? `<button data-day="${n}" data-i="${i}" class="block transition-transform active:scale-95">${card(p, 'aspect-[4/5] rounded p-1.5', { note: false })}</button>` : `<span class="grid aspect-[4/5] place-items-center rounded bg-ink/10 text-[18px] font-bold text-ink/40" role="img" aria-label="아직 풀지 않은 문장">?</span>`)).join('')}</div></section>`;
  };
  // 날이 쌓여도 느려지지 않게 열흘씩, 아래로 내려갈 때 이어 그린다
  const end = $('#more'), watch = new IntersectionObserver((seen) => {
    if (!seen.some((x) => x.isIntersecting)) return;
    $('#days').insertAdjacentHTML('beforeend', days.splice(0, 10).map(one).join(''));
    watch.unobserve(end); if (days.length) watch.observe(end);
  }, { root: $('#page'), rootMargin: '800px' });
  $('#days').innerHTML = days.splice(0, 10).map(one).join('');
  if (days.length) watch.observe(end);
  root.onclick = (e) => { const b = e.target.closest('[data-day]'); if (b) { sound.tick(); showPoster(posterOf(sentencesOf(+b.dataset.day)[b.dataset.i])); } };
}

// ───────── 편지 쓰기
/** opt: { preview, seed, reply } → letter.js의 composer */
export function letterPage(root, opt) {
  root.className = 'min-h-full bg-pink text-ink';
  root.innerHTML = band('!pt-0', `${topbar()}<div class="pb-9 pt-4 sm:pt-8">${heading('한 획 편지', 'max-w-[560px]')}<p class="mt-5 max-w-[34em] text-[18px] font-bold leading-snug sm:text-[20px]">획 하나를 빼고 보내세요. 받는 사람이 그 획을 그어야 편지가 완성됩니다.</p></div><div id="composer"></div>`);
  composer($('#composer'), opt);
}

// ───────── 소개
const chain = (chars) => `<div class="flex items-center gap-1.5">${chars.map((c, i) => { const m = i && mutations(chars[i - 1]).find((q) => q.to === c); return `${i ? '<span class="h-[3px] w-3 shrink-0 bg-current opacity-50 sm:w-5"></span>' : ''}<span class="block w-[19vw] max-w-[84px]">${textSVG(c, { width: 100, marks: m ? { 0: [m.add] } : {}, variants: m ? { 0: m.variants } : {}, cls: 'w-full' })}</span>`; }).join('')}</div>`;
export function aboutPage(root) {
  const hub = '그', near = [...new Map(mutations(hub).map((m) => [m.to, m])).values()];
  root.className = 'text-ink';
  const h2 = (t) => `<h2 class="text-[27px] font-bold leading-tight sm:text-[36px]">${t}</h2>`, p = (t) => `<p class="mt-4 max-w-[36em] text-[17px] leading-[1.75]">${t}</p>`;
  root.innerHTML = band('bg-sun !pt-0', `${topbar()}<div class="pt-4 sm:pt-10">${heading('획 하나가|뜻을 바꾼다', 'mb-8 max-w-[620px]')}${p('‘빚’에 한 획을 더하면 ‘빛’이 됩니다. 한 획 차이는 문장 속에서 그 한 획을 찾아 손으로 긋는 한글 놀이입니다. 매일 자정에 다섯 문장이 바뀌고, 놓친 날의 문장도 문장첩에서 풀 수 있습니다. 로그인도 광고도 없습니다. 기획부터 문장, 코드, 그림, 소리까지 AI가 만들고 사람이 기준과 책임을 맡은 작품입니다.')}</div>`)
    + band('bg-ink text-pale', `${h2('580년 전에 정해 둔 규칙')}${p('1446년에 나온 훈민정음 해례본은 글자 만든 법을 이렇게 풀이합니다. ㅋ은 ㄱ보다 소리가 조금 세게 나므로 획을 더했다고 합니다. ㄴ에서 ㄷ으로, ㄷ에서 ㅌ으로, ㅅ에서 ㅈ으로, ㅈ에서 ㅊ으로 가는 길도 같습니다. 이 게임은 여기에서 출발했습니다. 그리고 모음에 획을 더하는 길과 받침을 놓는 길까지, 한 번에 그을 수 있는 한 획을 모두 놀이로 넓혔습니다. ㄱ을 한 획으로 쓰듯, 손을 떼지 않으면 꺾어 그어도 한 획입니다. 그래서 ‘굴’도 한 획이면 ‘물’이 됩니다.')}<div class="mt-9 grid gap-x-14 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">${chain(['가', '카'])}${chain(['나', '다', '타'])}${chain(['사', '자', '차'])}${chain(['빗', '빚', '빛'])}${chain(['이', '의', '외'])}${chain(['우', '운', '윤'])}</div>`)
    + band('bg-sky', `<div class="grid items-center gap-8 sm:grid-cols-2"><div>${h2('한글 11,172자 사이에 놓인<br>24,234개의 한 획')}${p('한 획으로 건너갈 수 있는 글자를 모두 계산해 보았습니다. 갈래가 가장 많은 글자는 열두 자이고, ‘그’도 그중 하나입니다. 한 획만 더하면 아홉 글자가 됩니다. 게임은 이 길을 모두 알고 있어서, 정답이 아닌 획을 그어도 무슨 글자가 되었는지 보여 줍니다.')}</div>
        <div class="grid grid-cols-5 items-center gap-3"><div class="col-span-2">${textSVG(hub, { width: 100, cls: 'w-full' })}</div><div class="col-span-3 grid grid-cols-3 gap-3">${near.map((m) => textSVG(m.to, { width: 60, marks: { 0: [m.add] }, variants: { 0: m.variants }, cls: 'w-full' })).join('')}</div></div></div>`)
    + band('bg-white', `${h2('사람과 AI가 한 일')}
      <dl class="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <div><dt class="text-[19px] font-bold">AI가 맡은 일 (Claude Code · Claude Opus 5.6)</dt><dd class="mt-2 text-[17px] leading-[1.75]">기획과 규칙, 문장 300개와 덧말, 글자를 획으로 그리는 엔진, 손글씨 획 인식, 화면과 소리, 자동 검사까지 만들었습니다. 첫선이 나눈 단계로는 AI가 주저자인 C단계입니다.</dd></div>
        <div><dt class="text-[19px] font-bold">사람이 맡은 일</dt><dd class="mt-2 text-[17px] leading-[1.75]">이 공모전에 내기로 정하고, 시간이 오래 걸려도 좋으니 상을 받을 만한 수준까지 만들라는 기준을 세웠습니다. 보조 AI를 쓰도록 허락하며 모델과 노력 수준을 골랐고, 공개할 저장소를 정했습니다. 보조 AI에게 무엇을 맡길지는 AI가 정했습니다. 출품은 사람이 직접 했고, 작품에 대한 책임도 사람에게 있습니다.</dd></div>
        <div><dt class="text-[19px] font-bold">문장은 이렇게 걸렀습니다</dt><dd class="mt-2 text-[17px] leading-[1.75]">300문장 모두 정확히 한 획 차이인지 프로그램으로 검사했습니다. 그다음 답을 모르는 AI 검수자 셋이 100문장씩 풀며 어색하거나 불편한 문장을 골라냈고, 다른 검수자가 되풀이되는 말투를 짚었습니다. 그렇게 고친 문장과 덧말이 100곳이 넘습니다. 지금 있는 300문장은 모두 답을 모르는 AI가 풀어 본 모습 그대로입니다.</dd></div>
        <div><dt class="text-[19px] font-bold">글꼴 파일 없는 글자</dt><dd class="mt-2 text-[17px] leading-[1.75]">화면의 큰 글자는 글꼴이 아닙니다. 자모마다 획의 중심선을 정의하고 배치 규칙으로 한글 전체를 그립니다. 그래서 획 하나를 더하면 나머지 획이 비켜서며 자리를 내줍니다.</dd></div>
        <div><dt class="text-[19px] font-bold">AI가 틀렸던 것</dt><dd class="mt-2 text-[17px] leading-[1.75]">ㅊ의 꼭지를 세로 점처럼 그려서 ‘천사’가 ‘전사’로 읽혔고, 떨리는 손으로 그은 획을 다른 획으로 읽었습니다. ‘둘 다 …’라는 농담이 서른한 번이나 되풀이돼서 여덟 번만 남겼습니다. 틀린 것과 고친 과정을 함께 적어 두었습니다. <a class="font-bold underline underline-offset-4" href="${encodeURI(REPO_URL + '/blob/main/06_제작기록/AI_활용_내역.md')}" target="_blank" rel="noopener">AI 활용 내역 자세히</a></dd></div>
        <div><dt class="text-[19px] font-bold">낸 뒤에도 고칩니다</dt><dd class="mt-2 text-[17px] leading-[1.75]">사람이 개선을 지시하면 AI 검토자들이 처음 온 사람, 심사위원, 편지를 받은 사람의 눈으로 따로 흠을 찾고, 다른 AI가 하나씩 의심해 걸러 냅니다. 바꾼 문장은 답을 모르는 AI 둘이 다시 풀어 봅니다.</dd></div>
      </dl>`)
    + band('bg-pale', `<div class="grid gap-10 sm:grid-cols-2"><div>${h2('지키는 것')}<ul class="mt-4 grid gap-2 text-[17px] leading-[1.7]"><li>이름도 이메일도 묻지 않고, 방문 통계도 모으지 않습니다. 푼 기록은 이 기기에만 남습니다.</li><li>편지 내용은 주소의 # 뒤에 담기며 서버로 전송되지 않습니다.</li><li>그리기 어려운 분은 ‘골라서 풀기’나 키보드로 모든 문장을 풀 수 있습니다.</li></ul></div>
      <div>${h2('출처')}<ul class="mt-4 grid gap-2 text-[17px] leading-[1.7]"><li>본문 글꼴: IBM Plex Sans KR에서 쓰는 글자만 추려 이름을 바꾼 것 (<a class="underline underline-offset-4" href="${BASE}fonts/OFL.txt">SIL OFL 1.1</a>)</li><li>가획 원리: 훈민정음 해례본 제자해</li><li>그림과 소리는 모두 코드로 그때그때 만듭니다.</li><li><a class="underline underline-offset-4" href="${REPO_URL}" target="_blank" rel="noopener">전체 코드와 제작 기록</a></li></ul></div></div>
      <div class="mt-10 flex flex-wrap gap-2"><a class="pill bg-ink text-pale" href="#/play">오늘의 문장 풀기</a><a class="pill border-2 border-ink" href="#/letter">편지 쓰기</a></div>`)
    + voteBand();
}
export { voteStage };
