// 엔진 검사: 한글 전체의 획 규칙, 손글씨 획 읽기, 편지 주소, 오프라인 목록
// 실행: node tests/engine.test.mjs
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { layout } from '../js/hangul.js';
import { mutations, oneStrokeApart } from '../js/mutate.js';
import { typeset } from '../js/type.js';
import { recognize } from '../js/gesture.js';
import { resample, pathLength, outline } from '../js/ink.js';
import { DAYS } from '../data/sentences.js';
import { PAIRS } from '../data/words.js';

globalThis.addEventListener ??= () => {};
const { encode, decode, READY, gaps, breakLines } = await import('../js/letter.js');
const { KINDS } = await import('../js/fx.js');

let failed = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? '✓' : '✗'} ${name}${info ? ' — ' + info : ''}`); if (!ok) failed++; };

// 1. 11,172자마다: 한 획을 더하면 원래 획은 모두 남고 새 획은 꼭 하나인가, 외곽선이 온전한가
{
  let edges = 0, wrong = 0, broken = 0, most = ['', 0];
  for (let c = 0xac00; c <= 0xd7a3; c++) {
    const ch = String.fromCharCode(c), lay = layout(ch), old = Object.keys(lay.strokes), seen = new Set();
    for (const s of Object.values(lay.strokes)) if (/NaN|undefined|Infinity/.test(outline(s, lay.weight ?? 10)) || s.path.some(([x, y]) => x < -12 || y < -12 || x > 118 || y > 118)) broken++;
    for (const m of mutations(ch)) {
      seen.add(m.to);
      const now = Object.keys(layout(m.to, m.variants).strokes), kept = old.map((k) => m.map[k] || k), extra = now.filter((k) => !kept.includes(k));
      if (kept.some((k) => !now.includes(k)) || extra.length !== 1 || extra[0] !== m.add) wrong++;
    }
    edges += seen.size; if (seen.size > most[1]) most = [ch, seen.size];
  }
  check('한글 11,172자의 한 획 규칙', wrong === 0 && edges === 24234, `다리 ${edges.toLocaleString()}개, 어긋남 ${wrong}, 이웃이 가장 많은 글자 ‘${most[0]}’ ${most[1]}개`);
  check('모든 획의 외곽선', broken === 0, `깨지거나 칸을 벗어난 획 ${broken}`);
}

// 2. 사람 손을 흉내 낸 획(기울고, 짧거나 길고, 비껴가고, 떨리고, 거꾸로)을 바르게 읽는가
{
  let seed = 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), N = () => (R() + R() + R() - 1.5) / 1.5;
  const hand = (path, closed, k) => {
    let q = resample(path, 18, closed); if (closed) { const s = Math.floor(R() * q.length); q = [...q.slice(s), ...q.slice(0, s)]; q.push(q[0]); } if (R() < 0.2) q.reverse();
    const L = pathLength(path), c = [0, 1].map((i) => q.reduce((s, v) => s + v[i], 0) / q.length), a = N() * 0.22 * k, z = 1 + N() * 0.32 * k, d = [N() * 9 * k, N() * 9 * k], e = Math.min(1.6, L * 0.03) * k, f = R() * 6;
    return q.map(([x, y], i) => { const X = (x - c[0]) * z, Y = (y - c[1]) * z; return [c[0] + d[0] + X * Math.cos(a) - Y * Math.sin(a) + Math.sin(i / 3 + f) * e, c[1] + d[1] + X * Math.sin(a) + Y * Math.cos(a) + Math.sin(i / 2.5 + f) * e]; });
  };
  let n = 0, miss = 0, m2 = 0, fooled = 0;
  for (const p of DAYS.flat()) {
    const texts = [p[0], ...[].concat(p[1])], t = typeset(texts, 342, 560, { gap: 0.045 });
    for (let s = 0; s + 1 < texts.length; s++) {
      const a = [...texts[s]], g = oneStrokeApart(texts[s], texts[s + 1]), glyphs = t.cells.map((c) => ({ ch: a[c.index], ...c })), index = glyphs.findIndex((c) => c.index === g.index);
      const put = (c, pts) => pts.map(([x, y]) => [c.x + x * c.size / 100, c.y + y * c.size / 100]), goal = mutations(g.from).find((m) => m.to === g.to), want = { index, to: g.to };
      for (let k = 0; k < 4; k++) { n++; const r = recognize(put(glyphs[index], hand(goal.at[k % goal.at.length], goal.closed, 1.2)), glyphs, want); if (!r.ok || r.index !== index || r.m.to !== g.to) miss++; }
      const others = glyphs.flatMap((c, i) => mutations(c.ch).map((m) => ({ c, i, m }))).filter((o) => o.i !== index || o.m.to !== g.to);
      for (let k = 0; k < 4; k++) { m2++; const o = others[Math.floor(R() * others.length)], r = recognize(put(o.c, hand(o.m.at[0], o.m.closed, 0.6)), glyphs, want); if (r.ok && r.index === index && r.m.to === g.to) fooled++; }
    }
  }
  check('정답 획 읽기', miss / n < 0.01, `${n}번 중 ${n - miss}번`);
  check('딴 획을 정답으로 받아 주지 않기', fooled / m2 < 0.02, `${m2}번 중 잘못 받아 준 것 ${fooled}번`);
}

// 3. 편지
{
  const ready = READY.flatMap(([, l]) => l), wrong = ready.filter(([a, b, fx]) => !oneStrokeApart(a, b) || !KINDS.includes(fx));
  check('준비된 편지 문장', !wrong.length, `${ready.length}개 ${wrong.map((w) => w[0]).join(', ')}`);
  const bad = PAIRS.filter(([a, b]) => !oneStrokeApart(a, b));
  check('편지용 낱말 짝', !bad.length, `${PAIRS.length}쌍 ${bad.join(' ')}`);
  const trip = ready.every(([before, after, fx, bg]) => { const l = { before, after, from: '가나다', msg: '따옴표 " < & 이모지 🎍 줄바꿈 없음', bg, fx }, d = decode(encode(l)); return d && Object.keys(l).every((k) => d[k] === l[k]); });
  check('편지 주소로 담았다가 꺼내기', trip);
  check('망가진 주소 거르기', ['', 'zzz', '%%', encode({ before: '빚', after: '빛', bg: 'y', fx: 'ray' }).slice(0, 6), encode({ before: '가', after: '힣', bg: 'y', fx: 'ray' })].every((c) => decode(c) === null));
  const own = ['졸업 축하해 우리 막내', '엄마 사랑해요', '내일 만나', '고마워', '늦어서 미안해', '생일 축하해'].map((t) => gaps(breakLines(t)).length);
  check('직접 쓴 문장에서 뺄 획 찾기', own.every((k) => k >= 2), own.join(', '));
}

// 4. 오프라인 목록이 실제 파일과 맞는가
{
  const root = new URL('..', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8').match(/const FILES = ([\s\S]*?\]);/)[1], files = new Function(`return ${sw}`)();
  const need = ['js', 'data', 'fonts'].flatMap((d) => readdirSync(new URL(d, root)).filter((f) => /\.(js|woff2)$/.test(f)).map((f) => `${d}/${f}`));
  const gone = files.filter((f) => !existsSync(new URL(f, root))), left = need.filter((f) => !files.includes(f));
  check('오프라인에 담는 파일', !gone.length && !left.length, `${files.length}개 ${[...gone.map((f) => '없음 ' + f), ...left.map((f) => '빠짐 ' + f)].join(', ')}`);
}

process.exit(failed ? 1 : 0);
