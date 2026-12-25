// 아이콘·공유 그림·대표 이미지·홍보 그림 만들기
// 사용: npm i playwright-core  →  node make-images.mjs [이름 ...]    (크롬이 깔려 있어야 한다)
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), A = '01_작품_한획차이/icons/', C = '02_대표이미지/', P = '04_홍보물/';
const HI = ['항상|감시|합니다', '항상|감사|합니다'], DAILY = ['내일|보고 싶어', '매일|보고 싶어'], YEAR = '새해에는|항복|하세요';
const JOBS = {
  [A + 'icon-192.png']: ['icon', 192, 192, { r: 0.2 }],
  [A + 'icon-512.png']: ['icon', 512, 512, { r: 0.2 }],
  [A + 'icon-mask-512.png']: ['icon', 512, 512, { pad: 0.25 }],
  [A + 'apple-touch-icon.png']: ['icon', 180, 180, {}],
  [A + 'og.png']: ['og', 1200, 630, {}],
  [A + 'og-letter.png']: ['og', 1200, 630, { text: '행', before: '항', bg: 'p', kind: 'heart', title: '한 획|편지', marks: {}, line: '한 획만 그으면 완성됩니다' }],
  [A + 'og-letter-2.png']: ['mail', 1200, 630, {}],
  [C + '대표이미지_1600x1200.png']: ['split', 1600, 1200, {}],
  [C + '대표이미지_1600x1000.png']: ['split', 1600, 1000, { safe: 50 }],
  [C + '후보/가_빚과빛_글없음.png']: ['split', 1600, 1200, { cap: false, size: 0.84 }],
  [C + '후보/나_번지는순간.png']: ['flood', 1600, 1200, { r: 0.33 }],
  [C + '후보/다_빛하나.png']: ['flood', 1600, 1200, { r: 2 }],
  [P + '카드_1.png']: ['card', 1080, 1350, { before: HI[0], head: '획 하나가 모자란 문장', foot: '어디에 그으면 뜻이 뒤집힐까요?' }],
  [P + '카드_2.png']: ['card', 1080, 1350, { before: HI[0], after: HI[1], bg: 'y', kind: 'sun', head: '한 획만 그으면', foot: '방범 카메라 아래 붙은 문구였다' }],
  [P + '카드_3.png']: ['card', 1080, 1350, { before: DAILY[0], head: '이번에는 어느 글자일까요?', foot: '실마리: 하루도 빠짐없이' }],
  [P + '카드_4.png']: ['card', 1080, 1350, { before: DAILY[0], after: DAILY[1], bg: 'p', kind: 'heart', head: '한 획만 그으면', foot: '오늘 봤는데도 그렇다' }],
  [P + '카드_5.png']: ['title', 1080, 1350, {}],
  [P + '정사각_1080x1080.png']: ['split', 1080, 1080, { size: 0.82 }],
  [P + '스토리_1080x1920.png']: ['card', 1080, 1920, { before: YEAR, head: '획 하나가 빠진 새해 편지', foot: '어느 글자에 그어야 할까요?', url: true, safe: 220, size: 46 }],
};
const only = process.argv.slice(2);
const server = await serve(4181), browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto('http://127.0.0.1:4181/tools/art.html');
  await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 15000 });
  for (const [file, job] of Object.entries(JOBS)) {
    if (only.length && !only.some((o) => file.includes(o))) continue;
    const url = await page.evaluate((j) => window.art(...j), job), buf = Buffer.from(url.split(',')[1], 'base64'), to = path.join(ROOT, file);
    await mkdir(path.dirname(to), { recursive: true }); await writeFile(to, buf);
    console.log(file, Math.round(buf.length / 1024) + 'KB');
  }
} finally { await browser.close(); server.close(); }
