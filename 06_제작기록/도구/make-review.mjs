// 문장 검수표 만들기: 300문장을 사람이 읽고 표시할 수 있는 파일 하나로 뽑는다. (더블클릭으로 열린다)
// 사용: node 06_제작기록/도구/make-review.mjs
import { writeFileSync } from 'node:fs';
import { DAYS, START } from '../../01_작품_한획차이/data/sentences.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day0 = Date.parse(START + 'T00:00:00Z');
const mark = (a, b, side) => { const x = [...a], y = [...b]; return (side ? y : x).map((c, i) => (c === '|' ? ' ' : x[i] !== y[i] ? `<b class="text-hot">${c}</b>` : esc(c))).join(''); };
const rows = DAYS.map((d, i) => {
  const t = new Date(day0 + i * 864e5), date = `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${'일월화수목금토'[t.getUTCDay()]}`;
  return `<section class="mt-8"><h2 class="text-[18px] font-bold">${i + 1}일째 <span class="font-medium opacity-60">${date}</span></h2><ol class="mt-2 grid gap-px overflow-hidden rounded-lg">${d.map(([before, after, hint, note], k) => {
    const s = [before, ...[].concat(after)], h = [].concat(hint), id = `${i + 1}-${k + 1}`;
    return `<li data-id="${id}" class="grid gap-x-5 gap-y-1 bg-white p-3 sm:grid-cols-[76px_1fr_1fr_220px] sm:items-center"><label class="flex items-center gap-2 whitespace-nowrap text-[14px]"><input type="checkbox" class="h-5 w-5 accent-hot" aria-label="${id} 고칠 것">${id}</label><p class="text-[18px] font-bold leading-snug">${s.slice(1).map((b, j) => `${mark(s[j], b, 0)} <span class="opacity-40">→</span> ${mark(s[j], b, 1)}`).join('<br>')}</p><p class="text-[15px] leading-snug">${h.map((x) => `실마리: ${esc(x)}`).join('<br>')}<br><span class="opacity-70">덧말: ${esc(note)}</span></p><input type="text" placeholder="고칠 내용" class="h-10 w-full rounded border border-ink/30 px-2 text-[15px]"></li>`;
  }).join('')}</ol></section>`;
}).join('');
writeFileSync(new URL('../문장_검수표.html', import.meta.url), `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>문장 검수표</title><link rel="stylesheet" href="../01_작품_한획차이/css/style.css"><style>body{overflow:auto!important;background:#e6e9ee!important;user-select:text}</style>
<main class="mx-auto max-w-[1080px] p-5 pb-32"><h1 class="text-[28px] font-bold">문장 검수표</h1><p class="mt-2 max-w-[46em] text-[16px] leading-relaxed">어색하거나 마음에 걸리는 문장의 네모를 누르고 고칠 내용을 적으세요. 이 브라우저에 저장됩니다. 다 본 뒤 ‘고칠 것 복사’를 눌러 Claude에게 붙여 넣으면 그대로 고칠 수 있습니다. 앞뒤 문장은 반드시 한 획만 달라야 합니다.</p>${rows}</main>
<div class="fixed inset-x-0 bottom-0 flex flex-wrap items-center gap-3 bg-ink p-3 text-pale"><span id="n" class="px-2 text-[16px] font-bold"></span><button id="only" class="pill pill-sm bg-pale text-ink">고칠 것만 보기</button><button id="copy" class="pill pill-sm bg-pale text-ink">고칠 것 복사</button></div>
<script>
const K = 'han-hoek/review', data = JSON.parse(localStorage.getItem(K) || '{}'), li = [...document.querySelectorAll('li')]; let only = false;
const draw = () => { let n = 0; for (const e of li) { const d = data[e.dataset.id], on = d && (d.c || d.t); n += !!on; e.classList.toggle('ring-2', !!on); e.style.display = only && !on ? 'none' : ''; } document.querySelectorAll('section').forEach((s) => { s.style.display = [...s.querySelectorAll('li')].every((e) => e.style.display) ? 'none' : ''; }); document.querySelector('#n').textContent = '고칠 것 ' + n + '개'; };
for (const e of li) { const [c, t] = e.querySelectorAll('input'), d = data[e.dataset.id] || {}; c.checked = !!d.c; t.value = d.t || ''; e.oninput = () => { data[e.dataset.id] = { c: c.checked, t: t.value }; localStorage.setItem(K, JSON.stringify(data)); draw(); }; }
document.querySelector('#only').onclick = (e) => { only = !only; e.target.textContent = only ? '모두 보기' : '고칠 것만 보기'; draw(); };
document.querySelector('#copy').onclick = async (e) => { const s = li.filter((x) => data[x.dataset.id]?.c || data[x.dataset.id]?.t).map((x) => x.dataset.id + ' ' + x.querySelector('p').innerText.replace(/\\n/g, ' / ') + ' : ' + (data[x.dataset.id].t || '(어색함)')).join('\\n'); await navigator.clipboard.writeText(s || '고칠 것이 없습니다.'); e.target.textContent = '복사했어요'; setTimeout(() => { e.target.textContent = '고칠 것 복사'; }, 1500); };
draw();
</script></html>`);
console.log('06_제작기록/문장_검수표.html');
