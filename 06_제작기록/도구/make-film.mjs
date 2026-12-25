// 시연 영상: 진짜 게임을 크롬에서 돌리며 화면과 소리를 함께 담는다. 손가락만 흉내 낸다.
// 사용: PLAYWRIGHT=… node make-film.mjs 가로|세로 [출력 폴더]   (크롬과 ffmpeg가 있어야 한다)
import path from 'node:path';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');

const wide = process.argv[2] !== '세로', ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), OUT = path.resolve(process.argv[3] ?? path.join(ROOT, '05_시연영상'));
const [W, H, k] = wide ? [1280, 720, 1.5] : [540, 960, 2], PORT = wide ? 4182 : 4183; // 최종 1920×1080, 1080×1920. 크롬 탭 녹화는 1.25·1.5·1.75·2배만 제 크기로 담는다
const server = await serve(PORT);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--auto-accept-this-tab-capture', '--autoplay-policy=no-user-gesture-required', '--disable-accelerated-video-encode'] }); 
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: k, locale: 'ko-KR', timezoneId: 'Asia/Seoul' })).newPage();
  page.on('pageerror', (e) => console.error('화면 오류:', e.message));
  await page.addInitScript(() => { // 2027년 1월 1일의 문장으로 찍는다. 시계만 옮기고 흐르는 속도는 그대로 둔다.
    const D = Date, off = D.parse('2027-01-01T09:00:00+09:00') - D.now();
    globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
  });
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.evaluate(() => document.fonts.ready);
  const data = await page.evaluate(async ({ size, k }) => {
    const { stage, newFlow, setPanel } = await import('/js/play.js'), { mutations } = await import('/js/mutate.js'), { resample } = await import('/js/ink.js'), { sound } = await import('/js/sound.js');
    const $ = (s) => document.querySelector(s), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (f, ms = 9000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > ms) throw new Error('기다리다 멈춤: ' + f); await wait(20); } };
    // 손가락
    const F = document.body.appendChild(document.createElement('div')), R = 21;
    F.style.cssText = `position:fixed;left:0;top:0;z-index:99;width:${R * 2}px;height:${R * 2}px;border-radius:50%;background:rgba(255,255,255,.34);border:2.5px solid #fff;box-shadow:0 0 0 1.5px rgba(21,23,29,.55),0 5px 14px rgba(0,0,0,.28);pointer-events:none;opacity:0;transition:opacity .18s`;
    let at = [innerWidth * 0.82, innerHeight * 0.84];
    const put = (x, y, s = 1) => { at = [x, y]; F.style.transform = `translate(${x - R}px,${y - R}px) scale(${s})`; };
    const move = (a, b, ms, on = () => {}, s = 1) => new Promise((done) => { const t0 = performance.now(), f = (n) => { const t = Math.min(1, (n - t0) / ms), e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, q = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; put(...q, s); on(q); t < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
    const go = async (p, ms = 420) => { F.style.opacity = 1; await move(at, p, ms); };
    const fire = (type, [x, y], el = $('#stage')) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 }));
    const tap = async (sel, ms = 420) => { await until(() => $(sel)?.offsetParent !== null); const e = $(sel), r = e.getBoundingClientRect(), p = [r.left + r.width / 2, r.top + r.height / 2]; await go(p, ms); put(...p, 0.8); await wait(90); e.click(); put(...p, 1); await wait(60); F.style.opacity = 0; };
    const draw = async (index, m, ms = 380) => { // 획 하나를 사람 빠르기로
      const c = stage.cell(index), r = $('#stage').getBoundingClientRect(), raw = resample(m.add.endsWith('.k') ? m.at[0] : m.at.at(-1), 40, !!m.closed); if (m.closed) raw.push(raw[0]);
      const q = raw.map(([x, y], i) => [r.left + c.x + (x + Math.sin(i / 7) * 0.7) * c.size / 100, r.top + c.y + (y + Math.sin(i / 6 + 1) * 0.6) * c.size / 100]);
      await go(q[0], 460); put(...q[0], 0.82); fire('pointerdown', q[0]);
      await new Promise((done) => { const t0 = performance.now(); let i = 0; const f = (n) => { const t = Math.min(1, (n - t0) / ms), j = Math.floor((t * t * (3 - 2 * t)) * (q.length - 1)); while (i < j) { i++; fire('pointermove', q[i]); } put(...q[i], 0.82); t < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
      fire('pointerup', q.at(-1)); put(...q.at(-1), 1); F.style.opacity = 0;
    };
    const ready = () => until(() => stage.want && !stage.busy);
    const solve = async (read = 1150) => { await ready(); await wait(read); const g = stage.target(); await draw(g.index, g.m); };
    const miss = async (ch, to, read = 1000) => { await ready(); await wait(read); const t = [...stage.texts[stage.step]], c = stage.cells.find((x) => t[x.index] === ch); await draw(c.index, mutations(ch).find((m) => m.to === to)); await wait(700); };

    // 소리는 실시간으로 녹음하면 조각이 빠진다. 언제 무슨 소리를 냈는지 적어 두었다가 끝난 뒤 같은 코드로 다시 만든다.
    const cues = []; for (const [name, f] of Object.entries(sound)) sound[name] = (...a) => { cues.push([performance.now(), name, a]); return f(...a); };
    const score = async (from, sec) => {
      const off = new OfflineAudioContext(1, Math.ceil(sec * 48000), 48000), go = off.resume.bind(off), slots = new Map(); off.resume = () => Promise.resolve();
      globalThis.AudioContext = function () { return off; };
      const { sound: again } = await import('/js/sound.js?film');
      for (const [t, name, a] of cues) { const q = Math.max(1, Math.round((t - from) / 1000 * 375)) / 375; if (q < sec - 0.1) (slots.get(q) ?? slots.set(q, []).get(q)).push([name, a]); } // 375번에 1초(128표본씩)
      for (const [q, list] of slots) off.suspend(q).then(() => { for (const [name, a] of list) again[name](...a); go(); });
      const d = (await off.startRendering()).getChannelData(0), out = new Int16Array(d.length); for (let i = 0; i < d.length; i++) out[i] = Math.max(-1, Math.min(1, d[i])) * 32767; return new Uint8Array(out.buffer);
    };
    const b64 = (buf) => { let b = ''; for (let i = 0; i < buf.length; i += 32768) b += String.fromCharCode(...buf.subarray(i, i + 32768)); return btoa(b); };
    // 녹화 시작
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 60, width: size[0], height: size[1] }, preferCurrentTab: true });
    const rec = new MediaRecorder(s, { mimeType: 'video/mp4;codecs=avc3.640033', videoBitsPerSecond: 45e6 }), parts = [], marks = [], T0 = performance.now();
    rec.ondataavailable = (e) => parts.push(e.data); rec.start();
    const mark = (n) => marks.push([n, ((performance.now() - T0) / 1000).toFixed(2)]);

    mark('첫 화면'); await ready(); await wait(900); { const g = stage.target(); await draw(g.index, g.m, 300); }
    mark('빚과 빛'); await until(() => /맛보기/.test($('#bar').textContent)); await solve(1300); await until(() => $('#next')); await wait(1700); await tap('#next');
    mark('오늘의 문장'); await until(() => /일째/.test($('#bar').textContent));
    for (let i = 0; i < 5; i++) {
      if (i === 1) await miss('복', '볶').catch(() => {});
      await solve(i === 0 ? 1250 : 850); await until(() => $('#next')); await wait(i === 4 ? 1600 : 1350); mark(`${i + 1}번 풀이`); await tap('#next', 330); await wait(200);
    }
    mark('결과'); await until(() => !$('#page').hidden && $('#brag')); await wait(1900);
    await new Promise((done) => { const el = $('#page'), a = el.scrollTop, b = Math.min(el.scrollHeight - innerHeight, innerHeight * 0.92), t0 = performance.now(), f = (n) => { const t = Math.min(1, (n - t0) / 1300); el.scrollTop = a + (b - a) * (t * t * (3 - 2 * t)); t < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
    await wait(900);
    mark('편지'); location.hash = '#/letter'; await until(() => $('#composer #see')); await wait(900);
    { const el = $('#page'), y = $('#msgText').getBoundingClientRect().top + el.scrollTop - innerHeight * 0.42, a = el.scrollTop, t0 = performance.now(); await new Promise((done) => { const f = (n) => { const t = Math.min(1, (n - t0) / 700); el.scrollTop = a + (y - a) * (t * t * (3 - 2 * t)); t < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); }
    const type = async (sel, text) => { const e = $(sel); for (const c of text) { e.value += c; e.dispatchEvent(new Event('input', { bubbles: true })); await wait(46); } };
    await type('#msgText', '올해는 자주 보자. 떡국 먹으러 갈게!'); await type('#fromText', '지우'); await wait(250);
    $('#see').scrollIntoView({ block: 'center' }); await wait(150); await tap('#see');
    await solve(1300); await until(() => $('#done')); mark('편지 완성'); await wait(2300);
    mark('끝 화면'); newFlow(); $('#bar').innerHTML = ''; setPanel(`<p class="text-[24px] font-bold leading-snug">하루 다섯 문장, 로그인 없이 바로</p><p class="mt-1 text-[18px] font-bold">gyulbbe.github.io/202612_cheotseon</p>`);
    stage.compose(['한 획|차이'], { maxWidth: 760 }); const c = stage.cells[2]; const o = [c.x + c.size * 0.3, c.y + c.size * 0.12];
    await stage.show(0, 'y', { origin: o, marks: { [c.index]: ['cho.k'] }, effect: { kind: 'ray', x: o[0], y: o[1], size: 160 }, slow: true }); await wait(2600);
    mark('끝');
    await new Promise((d) => { rec.onstop = d; rec.stop(); }); s.getTracks().forEach((t) => t.stop());
    return { marks, cues: cues.length, video: b64(new Uint8Array(await new Blob(parts).arrayBuffer())), audio: b64(await score(T0, +marks.at(-1)[1] + 0.2)) };
  }, { size: [Math.round(W * k), Math.round(H * k)], k });
  await mkdir(OUT, { recursive: true });
  const raw = path.join(OUT, `raw-${wide ? 'w' : 'h'}.mp4`), out = path.join(OUT, wide ? '한획차이_시연_가로_1920x1080.mp4' : '한획차이_시연_세로_1080x1920.mp4');
  const pcm = raw.replace('.mp4', '.pcm'); await writeFile(raw, Buffer.from(data.video, 'base64')); await writeFile(pcm, Buffer.from(data.audio, 'base64'));
  console.log(data.marks.map((m) => m.join(' ')).join(' | '));
  const ff = (args, o = {}) => { const r = spawnSync('ffmpeg', ['-hide_banner', ...args], { maxBuffer: 1e8, ...o }); if (r.status) throw new Error(String(r.stderr)); return r; };
  const broken = String(ff(['-v', 'error', '-i', raw, '-f', 'null', '-']).stderr).split('\n').filter((l) => l.trim() && !/monotonically|Last message repeated/.test(l)); if (broken.length) throw new Error('녹화가 깨졌습니다. 다시 찍어 주세요.\n' + broken.slice(0, 3).join('\n'));
  // 멈춘 화면은 녹화되지 않아 영상이 소리보다 먼저 끝난다. 마지막 화면을 소리 끝까지 붙들어 둔다.
  ff(['-y', '-v', 'error', '-i', raw, '-itsoffset', '0.05', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', pcm, '-map', '0:v', '-map', '1:a', '-shortest', '-vf', `fps=60,tpad=stop_mode=clone:stop_duration=2,scale=${wide ? '1920:1080' : '1080:1920'}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]);
  const loud = +String(ff(['-i', out, '-af', 'volumedetect', '-vn', '-f', 'null', '-']).stderr).match(/max_volume: (\S+)/)[1]; if (loud < -30) throw new Error(`소리가 비었습니다(${loud}dB)`);
  const [R, G, B] = ff(['-v', 'error', '-sseof', '-0.6', '-i', out, '-frames:v', '1', '-vf', 'crop=60:60:8:ih/2,scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout; if (!(R > 235 && G > 180 && B < 140)) throw new Error(`끝 화면이 노랗지 않습니다(${R},${G},${B})`);
  console.log(`화면 온전함 · 소리 최고 ${loud}dB`);
  if (!process.env.KEEP_RAW) { await rm(raw); await rm(pcm); }
  console.log(path.relative(ROOT, out));
} finally { await browser.close(); server.close(); }
