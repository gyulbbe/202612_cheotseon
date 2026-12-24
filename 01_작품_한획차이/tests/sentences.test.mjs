// 문장 전수 검사: 앞뒤 문장이 정말 '한 획' 차이인지, 줄바꿈·장면·색이 올바른지, 겹치는 문제가 없는지.
// 실행: node tests/sentences.test.mjs
import { DAYS, PRACTICE, START } from '../data/sentences.js';
import { oneStrokeApart } from '../js/mutate.js';

const FX = 'ray sun snow rain petal leaf star wave bub coin conf heart pop zzz crack note step paper dot'.split(' ');
const BG = 'ysmlpwno'.split('');
const errors = [], notes = [], seen = new Map();
const flat = (s) => s.replace(/\|/g, ' ');
const len = (s) => [...s].filter((c) => /[가-힣]/.test(c)).length;

function check(p, where) {
  const [before, after, hint, note, fx, bg] = p;
  const err = (m) => errors.push(`${where} ${flat(before)}: ${m}`);
  const ladder = Array.isArray(after);
  const steps = ladder ? [before, ...after] : [before, after];
  if (ladder !== Array.isArray(hint)) err('실마리 모양이 다름');
  if (ladder && hint.length !== after.length) err('실마리 개수가 다름');
  if (![].concat(hint).every((h) => h && h.trim()) || !note) err('실마리나 덧말이 비었음');
  if (!FX.includes(fx)) err('없는 장면 ' + fx);
  if (!BG.includes(bg)) err('없는 색 ' + bg);
  for (let i = 1; i < steps.length; i++) {
    const r = oneStrokeApart(steps[i - 1], steps[i]);
    if (!r) err(`한 획 차이가 아님 → ${flat(steps[i])}`);
    const h = [].concat(hint)[i - 1] || '';
    // 실마리가 정답 낱말을 그대로 말해 버리지 않는지
    if (r) {
      const word = steps[i].replace(/\|/g, ' ').split(' ').find((w, k) => w !== steps[i - 1].replace(/\|/g, ' ').split(' ')[k]);
      const stem = word?.replace(/(이다|이었다|이었어|입니다|이|가|을|를|은|는|의|에|에서|으로|로|만|도)$/, '');
      if (stem && [...stem].length > 1 && h.includes(stem)) notes.push(`${where} 실마리에 정답이 있음: ${stem} / ${h}`);
    }
  }
  const lines = before.split('|');
  if (lines.length < 2 || lines.length > 3) notes.push(`${where} 줄 수 ${lines.length}: ${before}`);
  for (const l of lines) if (len(l) > 7) notes.push(`${where} 긴 줄: ${l}`);
  // 정답 글자가 있는 줄은 크게 보여야 한다
  let idx = [...before].findIndex((c, i) => c !== [...(ladder ? after[0] : after)][i]);
  const line = before.slice(0, idx).split('|').length - 1;
  if (len(lines[line]) > 6) notes.push(`${where} 문제 줄이 김(${len(lines[line])}자): ${lines[line]}`);
  for (const s of steps) {
    const k = flat(s);
    if (seen.has(k)) notes.push(`${where} 겹침: ${k} ↔ ${seen.get(k)}`);
    seen.set(k, where);
  }
}

check(PRACTICE, '연습');
const day0 = new Date(START + 'T00:00:00+09:00');
DAYS.forEach((d, i) => {
  if (d.length !== 5) errors.push(`${i + 1}일째 문장 수 ${d.length}`);
  const dow = new Date(+day0 + i * 864e5 + 9 * 36e5).getUTCDay();
  d.forEach((p, k) => {
    check(p, `${i + 1}-${k + 1}`);
    if (Array.isArray(p[1]) && k !== 4) errors.push(`${i + 1}-${k + 1} 사다리는 다섯 번째에만`);
  });
  if (dow === 6 && !Array.isArray(d[4][1])) notes.push(`${i + 1}일째(토) 사다리 없음`);
});

// 같은 글자 변화가 가까운 날에 되풀이되는지
const pairSeen = new Map();
DAYS.forEach((d, i) => d.forEach((p, k) => {
  const steps = [p[0], ...[].concat(p[1])];
  for (let s = 1; s < steps.length; s++) {
    const a = flat(steps[s - 1]).split(' '), b = flat(steps[s]).split(' ');
    const w = a.findIndex((x, j) => x !== b[j]);
    if (w < 0) continue;
    const key = a[w].slice(0, 2) + '→' + b[w].slice(0, 2);
    if (pairSeen.has(key)) notes.push(`${i + 1}-${k + 1} 같은 낱말 변화: ${key} ↔ ${pairSeen.get(key)}`);
    pairSeen.set(key, `${i + 1}-${k + 1}`);
  }
}));

const total = DAYS.flat().length, strokes = DAYS.flat().reduce((n, p) => n + [].concat(p[1]).length, 0);
console.log(`${DAYS.length}일 · 문장 ${total}개 · 획 ${strokes}개`);
if (process.argv.includes('-v')) for (const n of notes) console.log('  참고', n);
else console.log(`  참고 ${notes.length}건 (-v로 보기)`);
if (errors.length) { console.log(`오류 ${errors.length}건`); for (const e of errors) console.log('  ✗', e); process.exit(1); }
console.log('✓ 모든 문장이 정확히 한 획 차이입니다');
