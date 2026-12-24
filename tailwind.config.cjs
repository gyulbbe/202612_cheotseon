// CSS 다시 만들기(저장소 맨 위 폴더에서): npm i && npm run css
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./01_작품_한획차이/**/*.html', './01_작품_한획차이/js/**/*.js', './06_제작기록/도구/make-review.mjs'],
  theme: {
    screens: { sm: '640px', lg: '1024px', short: { raw: '(max-height: 620px)' }, side: { raw: '(orientation: landscape) and (max-height: 460px)' } },
    extend: {
      colors: {
        ink: '#15171d', pale: '#e6e9ee', hot: '#f0381b', sun: '#ffd319', sky: '#79c8ff', mint: '#74dfb0',
        lilac: '#c3b1ff', pink: '#ffb8cf', apricot: '#ffb876', night: '#1c2566',
        fg: 'var(--fg)', bg: 'var(--bg)',
      },
      fontFamily: { ui: ['HanHoek', '"Apple SD Gothic Neo"', '"Noto Sans KR"', '"Malgun Gothic"', 'sans-serif'], sys: ['"Apple SD Gothic Neo"', '"Noto Sans KR"', '"Malgun Gothic"', 'system-ui', 'sans-serif'] },
      keyframes: {
        rise: { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } },
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
        nudge: { '0%,100%': { transform: 'none' }, '50%': { transform: 'translateY(-5px)' } },
        ink: { from: { clipPath: 'inset(0 100% 0 0)' }, to: { clipPath: 'inset(0 0 0 0)' } },
        inkdown: { from: { clipPath: 'inset(0 0 100% 0)' }, to: { clipPath: 'inset(0 0 0 0)' } },
      },
      animation: { rise: 'rise .45s cubic-bezier(.2,.7,.2,1) both', fade: 'fade .3s ease both', nudge: 'nudge 1.1s ease-in-out 3', ink: 'ink .3s ease-out both', inkdown: 'inkdown .3s ease-out both' },
    },
  },
};
