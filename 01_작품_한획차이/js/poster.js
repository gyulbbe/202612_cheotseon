// 포스터: 뒤집은 문장을 그림 한 장(PNG)으로 만든다. 화면과 같은 조판·같은 장면을 캔버스에 다시 그린다.

import { typeset, glyph, outlines } from './type.js';
import { fx } from './fx.js';
import { THEMES, HOT } from './theme.js';
import { mutations } from './mutate.js';

const SYS = '"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif', FONT = `HanHoek, ${SYS}`;

/** 앞 문장과 뒤 문장에서 빨갛게 칠할 획을 찾는다 → { marks, variants, index } */
export function markOf(before, after) {
  const a = [...before], b = [...after], index = a.findIndex((c, i) => c !== b[i]);
  const m = index < 0 ? null : mutations(a[index]).find((q) => q.to === b[index]);
  return m ? { index, marks: { [index]: [m.add] }, variants: { [index]: m.variants } } : { index: -1, marks: {}, variants: {} };
}

/** 캔버스에 획으로 된 문장을 그린다. 놓인 크기를 돌려준다. */
export function drawText(c, text, { x, y, w, h, fg, marks = {}, variants = {}, max, align, valign = 0.46, gap }) {
  const t = typeset(text, w, h, { max, align, gap }), ch = [...text], x0 = x + (align === 'left' ? 0 : (w - t.width) / 2), y0 = y + (h - t.height) * valign;
  c.lineJoin = 'round';
  for (const k of t.cells) {
    const g = glyph(ch[k.index], variants[k.index]);
    c.save(); c.translate(x0 + k.x, y0 + k.y); c.scale(k.size / 100, k.size / 100);
    if (g.text) { c.fillStyle = fg; c.font = `700 88px ${FONT}`; c.fillText(g.text, 3, 82); }
    const red = (id) => !!marks[k.index]?.includes(id);
    for (const [id, d] of Object.entries(outlines(g)).sort(([a], [b]) => red(a) - red(b))) { const p = new Path2D(d); c.fillStyle = c.strokeStyle = red(id) ? HOT : fg; c.lineWidth = 3; c.fill(p, 'evenodd'); c.stroke(p); }
    c.restore();
  }
  const cell = t.cells.find((k) => marks[k.index]);
  if (!cell) return { ...t, x: x0, y: y0 };
  // 빨간 획의 한가운데: 장면이 번져 나오는 자리
  const path = glyph(ch[cell.index], variants[cell.index]).strokes[marks[cell.index][0]].path, mid = [0, 1].map((i) => path.reduce((s, q) => s + q[i], 0) / path.length);
  return { ...t, x: x0, y: y0, spot: [x0 + cell.x + mid[0] * cell.size / 100, y0 + cell.y + mid[1] * cell.size / 100, cell.size] };
}

/** 어절 단위 줄바꿈. 한 어절이 폭보다 길면 글자 단위로 자른다. */
export function wrap(c, text, width) {
  const out = [''], fits = (t) => c.measureText(t).width <= width;
  for (const word of text.split(' ')) {
    const t = out.at(-1) ? out.at(-1) + ' ' + word : word;
    if (fits(t)) { out[out.length - 1] = t; continue; }
    if (out.at(-1)) out.push('');
    for (const ch of word) { if (fits(out.at(-1) + ch)) out[out.length - 1] += ch; else out.push(ch); }
  }
  return out;
}

/**
 * 포스터 한 장. W×H는 최종 픽셀, u는 화면 1px이 몇 픽셀인지(장면의 밀도).
 * from: 편지일 때 보낸 사람. bare: 글과 서명을 빼고 그림만.
 */
export async function poster({ before, after, note, kind, bg, from }, { W = 1080, H = 1350, u = 2.5, bare = false, seed, t = 2.4 } = {}) {
  await document.fonts?.load?.(`700 20px HanHoek`, '한획').catch(() => {});
  const w = W / u, h = H / u, T = THEMES[bg], pad = 30;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const { marks, variants } = markOf(before, after);
  // 아래 글의 줄 수를 먼저 세어 글자 자리를 정한다. 편지글에는 어떤 글자가 올지 몰라 기기의 글꼴을 쓴다.
  const face = from ? SYS : FONT, sign = from?.trim();
  let size = 19, lines = [];
  if (note && !bare) for (; size >= 14; size -= 1.5) { c.font = `700 ${size}px ${face}`; lines = wrap(c, note, w - pad * 2); if (lines.length < 5) break; }
  const lead = size * 1.38, block = lines.length * lead + (sign ? 24 : 0);
  const top = bare ? pad : 84, bottom = bare ? pad : Math.max(128, 76 + block);
  const area = { x: pad, y: top, w: w - pad * 2, h: h - top - bottom };
  // 장면의 중심은 새 획이므로 글자 자리를 먼저 잰다
  const probe = document.createElement('canvas').getContext('2d');
  const { spot = [w / 2, h / 2, w / 3], y: y0, height } = drawText(probe, after, { ...area, fg: T.fg, marks, variants });
  const back = document.createElement('canvas');
  fx(back, kind, { x: spot[0], y: spot[1], size: spot[2], theme: T, still: t, w, h, dpr: u, seed, rim: bare ? [0, 0] : [top - 16, bottom], text: [y0, y0 + height] });
  c.fillStyle = T.bg; c.fillRect(0, 0, W, H);
  c.drawImage(back, 0, 0);
  c.scale(u, u);
  drawText(c, after, { ...area, fg: T.fg, marks, variants });
  if (!bare) {
    c.fillStyle = T.fg; c.textBaseline = 'alphabetic';
    c.font = `500 14px ${FONT}`;
    c.fillText(from ? '한 획이 빠진 편지였습니다' : '원래는 이 문장이었습니다', pad, 40);
    c.font = `700 16px ${face}`;
    c.fillText(before.replace(/\|/g, ' '), pad, 61);
    const y = h - 60 - block + size;
    c.font = `700 ${size}px ${face}`;
    lines.forEach((l, i) => c.fillText(l, pad, y + i * lead));
    if (sign) { c.font = `700 15px ${face}`; c.fillText(sign, pad, y + lines.length * lead + 1); }
    c.font = `500 13px ${FONT}`; c.fillText('gyulbbe.github.io/202612_cheotseon', pad, h - 27);
    drawText(c, '한 획 차이', { x: w - pad - 92, y: h - 47, w: 92, h: 26, fg: T.fg, marks: { 4: ['cho.k'] }, valign: 1 });
  }
  return canvas;
}
