// 한 획 편지: 문장에서 획 하나를 빼고 보낸다. 내용은 주소의 # 뒤에 담기고 어디에도 저장되지 않는다.

import { mutations, oneStrokeApart } from './mutate.js';
import { isHangul, decompose, compose, CHO, JUNG, JONG } from './hangul.js';
import { textSVG, esc } from './type.js';
import { THEMES } from './theme.js';
import { KINDS } from './fx.js';
import { markOf } from './poster.js';
import { DAYS } from '../data/sentences.js';
import { PAIRS } from '../data/words.js';
import { BASE } from './config.js';
import { $, icon, shareText } from './ui.js';
import { sound } from './sound.js';

// ───────── 주소에 담기
const KEYS = Object.keys(THEMES).filter((k) => k.length === 1);
export function encode({ before, after, from = '', msg = '', bg, fx }) {
  const index = [...after].findIndex((c, i) => c !== [...before][i]);
  const s = [KEYS.indexOf(bg).toString(36) + KINDS.indexOf(fx).toString(36) + index.toString(36).padStart(2, '0') + [...before][index] + after, from, msg.replace(/\s+/g, ' ')].join('\n');
  let bin = '';
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); bin += String.fromCharCode(c >> 8, c & 255); }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(code) {
  try {
    const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    let s = '';
    for (let i = 0; i + 1 < bin.length; i += 2) s += String.fromCharCode((bin.charCodeAt(i) << 8) | bin.charCodeAt(i + 1));
    const [head, from = '', msg = ''] = s.split('\n'), c = [...head];
    const bg = KEYS[parseInt(c[0], 36)], fx = KINDS[parseInt(c[1], 36)], index = parseInt(c[2] + c[3], 36), after = c.slice(5).join('');
    const b = [...after]; b[index] = c[4];
    const before = b.join('');
    if (!bg || !fx || [...after].length > 40 || !oneStrokeApart(before, after)) return null;
    return { before, after, from: from.slice(0, 12), msg: msg.slice(0, 80), bg, fx };
  } catch { return null; }
}
export const linkOf = (l) => `${BASE}letter/#${encode(l)}`;
/** 편지를 '한 문장' 모양으로 */
export const asPuzzle = (l) => ({ before: l.before, afters: [l.after], hints: [null], note: l.msg, fx: l.fx, bg: l.bg, from: l.from || ' ' });

// ───────── 어느 획을 뺄까
const strip = new Map();
function removals(ch) { // 획 하나를 더해 ch가 되는 글자들
  if (strip.has(ch)) return strip.get(ch);
  const p = decompose(ch), out = [];
  const tryOne = (q) => { const c = compose(q); if (c !== ch && mutations(c).some((m) => m.to === ch)) out.push(c); };
  for (const cho of CHO) tryOne({ ...p, cho });
  for (const jung of JUNG) tryOne({ ...p, jung });
  for (const jong of JONG) tryOne({ ...p, jong });
  strip.set(ch, out);
  return out;
}
let dict;
function meaningful() { // 말이 되는 짝: 손으로 고른 목록 + 300문장에서 바뀐 두 글자
  if (dict) return dict;
  dict = PAIRS.slice();
  for (const d of DAYS) for (const p of d) { const s = [p[0], ...[].concat(p[1])]; for (let i = 1; i < s.length; i++) { const a = [...s[i - 1]], b = [...s[i]], k = a.findIndex((c, j) => c !== b[j]); for (const [x, y] of [[k - 1, k + 1], [k, k + 2]]) { const u = a.slice(x, y).join(''), v = b.slice(x, y).join(''); if (/^[가-힣]{2}$/.test(u)) dict.push([u, v]); } } }
  return dict;
}
const UNKIND = '죽놈년좆씹'; // 축하가 ‘죽하’로 보이는 일이 없게
/** 문장에서 뺄 수 있는 획들. 말이 되는 것(real)부터 최대 여섯 개. */
export function gaps(after) {
  const c = [...after], list = [];
  c.forEach((ch, i) => { if (!isHangul(ch)) return; for (const from of removals(ch)) { if (UNKIND.includes(from)) continue; const b = c.slice(); b[i] = from; list.push({ before: b.join(''), index: i, from, to: ch, score: 0 }); } });
  for (const g of list) {
    for (const [u, v] of meaningful()) { const n = [...v].length; for (let s = Math.max(0, g.index - n + 1); s <= g.index; s++) if (c.slice(s, s + n).join('') === v && [...g.before].slice(s, s + n).join('') === u) g.score = Math.max(g.score, 10 + n); }
    g.real = g.score > 0;
    // 말이 안 되더라도, 소리가 닮은 자음 가획(ㅈ→ㅊ, ㄷ→ㅌ, ㄱ→ㅋ, ㅅ→ㅈ)이 읽기에 재미있다
    const a = decompose(g.from), b = decompose(g.to);
    if (!g.real) g.score = a.cho !== b.cho && !'ㅁ'.includes(b.cho) ? 3 : a.jung !== b.jung ? 2 : a.jong && a.jong !== b.jong ? 1.5 : 1;
  }
  list.sort((a, b) => b.score - a.score);
  const real = list.filter((g) => g.real).slice(0, 4), out = real.slice(), used = new Set(real.map((g) => g.index));
  for (const g of list) { if (out.length >= Math.max(4, Math.min(6, real.length + 2))) break; if (g.real || used.has(g.index)) continue; used.add(g.index); out.push(g); } // 나머지는 글자마다 하나씩만
  return out;
}

/** 직접 쓴 문장을 최대 세 줄로 나눈다. */
export function breakLines(text) {
  const w = text.trim().replace(/\|/g, ' ').split(/\s+/).filter(Boolean);
  if (w.length < 2) return w.join('');
  const len = (l) => [...l.join(' ')].length;
  let best = null;
  const cut = (lines) => { const L = lines.map(len), cost = Math.max(...L) * 10 + L.reduce((s, n) => s + (Math.max(...L) - n), 0) + (lines.length === 1 ? 20 : 0) + (lines.length === 3 ? 4 : 0); if (!best || cost < best.cost) best = { cost, lines }; };
  cut([w]);
  for (let i = 1; i < w.length; i++) { cut([w.slice(0, i), w.slice(i)]); for (let j = i + 1; j < w.length; j++) cut([w.slice(0, i), w.slice(i, j), w.slice(j)]); }
  return best.lines.map((l) => l.join(' ')).join('|');
}

// ───────── 고를 수 있는 문장들: [획이 빠진 문장, 온전한 문장, 장면, 색]
export const READY = [
  ['새해', [['새해에는|항복하세요', '새해에는|행복하세요', 'conf', 'y'], ['사해 복|많이|받으세요', '새해 복|많이|받으세요', 'sun', 'p'], ['나 잘될|거야', '다 잘될|거야', 'ray', 'm'], ['새해엔|부지 되세요', '새해엔|부자 되세요', 'coin', 'o'], ['목포까지|한 걸음 더', '목표까지|한 걸음 더', 'step', 's'], ['올해도|고상하셨어요', '올해도|고생하셨어요', 'snow', 'n']]],
  ['고마움', [['참|고미워', '참|고마워', 'petal', 'y'], ['늘|감시합니다', '늘|감사합니다', 'heart', 'w'], ['내겐|이미 있는|사람', '내겐|의미 있는|사람', 'ray', 'o']]],
  ['사랑', [['내일|보고 싶어', '매일|보고 싶어', 'heart', 'p'], ['너는 나의|벌이야', '너는 나의|별이야', 'star', 'n'], ['나는 너|사랑해', '나는 더|사랑해', 'heart', 'y'], ['너와|일상을|함께', '너와|일생을|함께', 'petal', 'l']]],
  ['축하', [['상일|축하해', '생일|축하해', 'conf', 'p'], ['드디어|미쳤구나', '드디어|마쳤구나', 'conf', 'm'], ['역시 네가|초고야', '역시 네가|최고야', 'pop', 'o']]],
  ['안부', [['소심히|와', '조심히|와', 'step', 's'], ['정말|니안해', '정말|미안해', 'rain', 'l'], ['우리|내주 보자', '우리|매주 보자', 'dot', 'm']]],
];
const LOOK = { y: 'ray', s: 'bub', m: 'leaf', l: 'dot', p: 'heart', w: 'paper', o: 'pop', n: 'star' };

/** 쓰던 편지. 미리 보기나 다른 화면에 다녀와도 남아 있고, 창을 닫으면 사라진다. */
let draft = { tab: 0, pick: 0, own: '', gap: 0, from: '', msg: '', bg: null };

/** 편지 쓰기 화면. preview(편지, 단추): 받는 사람의 화면을 미리 보여 준다. seed: 놀이터에서 들고 온 문장. reply: 받은 편지에 답하러 왔다 */
export function composer(root, { preview, seed, reply }) {
  if (seed) draft = { ...draft, tab: 'own', own: seed.replace(/\|/g, ' '), gap: 0 };
  else if (reply && !draft.own && !draft.msg && !draft.from) draft = { ...draft, tab: 1, pick: 0, bg: null }; // 방금 받은 문장이 그대로 골라지지 않게 ‘고마움’부터
  const s = draft;
  const options = () => (s.tab === 'own' ? gaps(breakLines(s.own)).map((g) => [g.before, breakLines(s.own), null, null, g.real]) : READY[s.tab][1]);
  const current = () => { const o = options()[s.tab === 'own' ? s.gap : s.pick]; if (!o) return null; const bg = s.bg || o[3] || 'y'; return { before: o[0], after: o[1], fx: o[2] || LOOK[bg], bg, from: s.from.trim(), msg: s.msg.trim() }; };
  root.innerHTML = `
    <div class="mx-auto grid max-w-[1040px] gap-8 lg:grid-cols-[1fr_340px] lg:items-start">
      <div class="grid gap-7">
        <section><h2 class="text-[20px] font-bold">1. 무슨 말을 보낼까요?</h2>
          <div id="tabs" class="mt-3 flex flex-wrap gap-2"></div>
          <label id="own" class="mt-4 block" hidden><span class="text-[15px]">스무 글자 안팎이 읽기 좋아요.</span>
            <input id="ownText" maxlength="28" autocomplete="off" enterkeyhint="done" placeholder="예: 졸업 축하해 우리 막내" class="mt-1 h-14 w-full rounded-lg border-2 border-ink bg-white px-4 text-[18px] font-bold text-ink placeholder:font-medium placeholder:text-ink/40"></label></section>
        <section><h2 class="text-[20px] font-bold">2. 어느 획을 뺄까요?</h2><p id="tip" class="mt-1 text-[15px]"></p>
          <div id="cards" class="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3"></div></section>
        <section><h2 class="text-[20px] font-bold">3. 획을 그으면 나타날 말</h2>
          <textarea id="msgText" maxlength="80" rows="2" placeholder="완성한 뒤에 보일 한마디 (안 써도 돼요)" class="mt-3 w-full resize-none rounded-lg border-2 border-ink bg-white px-4 py-3 text-[17px] leading-snug text-ink placeholder:text-ink/40"></textarea>
          <input id="fromText" maxlength="12" autocomplete="off" placeholder="보내는 사람" class="mt-2 h-14 w-full rounded-lg border-2 border-ink bg-white px-4 text-[17px] text-ink placeholder:text-ink/40"></section>
      </div>
      <aside class="grid gap-3 lg:sticky lg:top-6"><h2 class="text-[20px] font-bold lg:sr-only">4. 색을 고르고 보내기</h2>
        <div id="view" class="hidden aspect-[4/5] overflow-hidden rounded-lg lg:block"></div>
        <div id="colors" class="grid grid-cols-8 gap-1.5" role="group" aria-label="번질 색"></div>
        <button id="see" class="pill border-2 border-ink">받는 화면 미리 보기</button>
        <button id="send" class="pill bg-ink text-pale">${icon.share.replace('<svg', '<svg class="h-5 w-5"')}편지 주소 보내기</button>
        <p class="text-[14px] leading-snug">획이 빠진 문장은 보내는 글에도 적힙니다. 나머지 내용은 주소 안에만 들어 있고, 어디에도 저장되지 않습니다.</p></aside>
    </div>`;
  const draw = () => {
    $('#tabs', root).innerHTML = [...READY.map(([n], i) => [n, i]), ['직접 쓰기', 'own']].map(([n, i]) => `<button class="pill pill-sm ${s.tab === i ? 'bg-ink text-pale' : 'border-2 border-ink'}" data-tab="${i}" aria-pressed="${s.tab === i}">${n}</button>`).join('');
    $('#own', root).hidden = s.tab !== 'own';
    drawCards();
  };
  const drawCards = () => {
    const list = options(), on = s.tab === 'own' ? s.gap : s.pick;
    $('#tip', root).textContent = s.tab !== 'own' ? '받는 사람은 이렇게 획이 빠진 문장을 먼저 봅니다.' : !s.own.trim() ? '위에 문장을 쓰면 뺄 수 있는 획을 찾아 드려요.' : list.length ? (list[0][4] ? '빼도 말이 되는 자리부터 보여 드려요.' : '읽을 만한 자리부터 골랐어요.') : '한글 문장을 써 주세요.';
    $('#cards', root).innerHTML = list.map(([b, a], i) => `<button data-card="${i}" aria-pressed="${on === i}" aria-label="${esc(b.replace(/\|/g, ' '))}" class="grid aspect-[5/4] place-items-center rounded-lg bg-ink p-4 text-pale outline-offset-2 ${on === i ? 'ring-4 ring-hot' : ''}">${textSVG(b, { width: 150, height: 104, cls: 'max-h-full w-full', label: '' })}</button>`).join('');
    drawView();
  };
  const drawView = () => {
    const l = current();
    $('#colors', root).innerHTML = KEYS.map((k) => `<button data-bg="${k}" aria-label="${{ y: '노랑', s: '하늘', m: '민트', l: '연보라', p: '분홍', w: '흰색', o: '살구', n: '밤' }[k]}" aria-pressed="${l?.bg === k}" class="aspect-square w-full rounded-full border-2 border-ink ${l?.bg === k ? 'ring-4 ring-hot' : ''}" style="background:${THEMES[k].bg}"></button>`).join('');
    $('#see', root).disabled = $('#send', root).disabled = !l;
    if (!l) { $('#view', root).innerHTML = ''; return; }
    const T = THEMES[l.bg], q = markOf(l.before, l.after);
    $('#view', root).innerHTML = `<div class="flex h-full flex-col justify-between p-6" style="background:${T.bg};color:${T.fg}"><div class="grid min-h-0 flex-1 grid-rows-1 place-items-center">${textSVG(l.after, { width: 280, height: 260, marks: q.marks, variants: q.variants, cls: 'max-h-full w-full' })}</div><p class="mt-4 font-sys text-[15px] font-bold">${esc(l.msg)}${l.from ? `<br>${esc(l.from)}` : ''}</p></div>`;
  };
  root.onclick = (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.tab) { s.tab = t.dataset.tab === 'own' ? 'own' : +t.dataset.tab; s.pick = s.gap = 0; s.bg = null; sound.tick(); draw(); $(s.tab === 'own' ? '#ownText' : `[data-tab="${s.tab}"]`, root).focus({ preventScroll: true }); }
    else if (t.dataset.card) { s[s.tab === 'own' ? 'gap' : 'pick'] = +t.dataset.card; sound.tick(); drawCards(); $(`[data-card="${t.dataset.card}"]`, root).focus({ preventScroll: true }); }
    else if (t.dataset.bg) { s.bg = t.dataset.bg; sound.tick(); drawView(); $(`[data-bg="${t.dataset.bg}"]`, root).focus({ preventScroll: true }); }
    else if (t.id === 'see') preview(current(), t);
    else if (t.id === 'send') { const l = current(); shareText(`“${l.before.replace(/\|/g, ' ')}”\n앗, 획 하나를 빠뜨렸어요. 찾아서 그어 주세요.`, linkOf(l), '편지 주소를 복사했어요. 대화창에 붙여 넣으세요.'); }
  };
  root.oninput = (e) => { if (e.target.id === 'ownText') { s.own = e.target.value; s.gap = 0; drawCards(); } else if (e.target.id === 'msgText') { s.msg = e.target.value; drawView(); } else if (e.target.id === 'fromText') { s.from = e.target.value; drawView(); } };
  for (const [id, v] of [['#ownText', s.own], ['#msgText', s.msg], ['#fromText', s.from]]) $(id, root).value = v;
  draw();
}
