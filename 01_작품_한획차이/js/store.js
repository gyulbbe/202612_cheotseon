// 기록: 이 기기(localStorage)에만 남는다. 서버로 보내는 것은 없다.

import { START, DAYS } from '../data/sentences.js';

const KEY = 'han-hoek/1';
// 저장된 내용이 손상됐어도 앱은 열려야 한다. 모양이 맞는 기록만 받아들인다.
const record = (r) => (Number.isFinite(r?.t) ? { t: Math.max(1, Math.round(r.t)), h: Number.isFinite(r.h) ? r.h : 0 } : null);
function clean(d) {
  const out = { sound: d?.sound !== false, practiced: d?.practiced === true, strokes: d?.strokes > 0 ? Math.floor(d.strokes) : 0, days: {} };
  for (const [n, v] of Object.entries(d?.days ?? {})) if (/^[1-9]\d{0,4}$/.test(n) && Array.isArray(v) && v.length === 5) out.days[n] = v.map(record);
  return out;
}
let data = clean(null), usable = true; // 저장소를 못 쓰는 환경에서는 화면을 닫을 때까지만 기억한다
const load = () => { if (usable) try { data = clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* 지금 기억하는 것을 그대로 쓴다 */ } };
/** 쓰기 직전에 다시 읽는다. 다른 탭에서 푼 기록을 덮어쓰지 않도록. */
const write = (change) => { load(); change(data); try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { usable = false; } };
load();
addEventListener('storage', (e) => { if (!e.key || e.key === KEY) load(); });
addEventListener('pageshow', load);

export const store = {
  get sound() { return data.sound; }, set sound(v) { write((d) => { d.sound = v; }); },
  get practiced() { return data.practiced; }, set practiced(v) { write((d) => { d.practiced = v; }); },
  get strokes() { return data.strokes; },
  addStroke() { write((d) => { d.strokes++; }); },
  /** 그날의 기록: 문장마다 { t: 그은 획 수, h: 받은 도움 } 또는 null */
  day(n) { return data.days[n] || [null, null, null, null, null]; },
  solve(n, i, rec) { write((d) => { const l = (d.days[n] || [null, null, null, null, null]).slice(); l[i] = rec; d.days[n] = l; }); },
  done(n) { return this.day(n).every(Boolean); },
  solved() { return Object.values(data.days).reduce((s, d) => s + d.filter(Boolean).length, 0); },
  /** 오늘(또는 어제)까지 이어진 날 수 */
  streak(today) { let n = this.done(today) ? today : today - 1, s = 0; while (n > 0 && this.done(n)) { s++; n--; } return s; },
};

// ── 날짜: 어느 나라에 있든 한국 시각 자정에 바뀐다
const DAY = 864e5, KST = 9 * 36e5;
const day0 = Date.parse(START + 'T00:00:00+09:00');
export const today = () => Math.max(1, Math.floor((Date.now() - day0) / DAY) + 1);
export const toMidnight = () => DAY - ((Date.now() - day0) % DAY + DAY) % DAY;
export function dateOf(n) {
  const d = new Date(day0 + (n - 1) * DAY + KST);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: '일월화수목금토'[d.getUTCDay()] };
}
export const dateText = (n) => { const d = dateOf(n); return `${d.m}월 ${d.d}일 ${d.w}요일`; };

/** n일째의 다섯 문장. 준비한 날을 다 쓰면 처음부터 다시 돈다. */
export const sentencesOf = (n) => DAYS[(n - 1) % DAYS.length].map(parse);
export function parse(p) {
  const [before, after, hint, note, fx, bg] = p;
  return { before, afters: [].concat(after), hints: [].concat(hint), note, fx, bg };
}
