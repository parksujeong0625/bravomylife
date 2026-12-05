import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Casty 브랜드 (사업소개서 기준). 기존 토큰 이름을 유지해 화면 전체가 한 번에 바뀌도록 매핑
        ink: { DEFAULT: '#FFFFFF', 2: '#F7F7F9', 3: '#F1F2F5', line: '#E6E7EB' }, // 배경 계열
        gold: { DEFAULT: '#EE3030', light: '#E52B2B', deep: '#C81E1E', dim: '#FFEDEE' }, // Casty Red
        ivory: { DEFAULT: '#16181F', dim: '#5F6470', mute: '#9A9EA8' }, // 텍스트 계열
        velvet: '#2D8CFF', // 파랑 캐릭터 포인트
        casty: { red: '#EE3030', ink: '#16181F', gray: '#5F6470', light: '#F7F7F9', pink: '#FFEDEE', blue: '#2D8CFF' },
      },
      fontFamily: {
        display: ['"Noto Sans KR"', '-apple-system', 'BlinkMacSystemFont', '"Apple SD Gothic Neo"', 'sans-serif'],
        serif: ['"Noto Sans KR"', '-apple-system', 'BlinkMacSystemFont', '"Apple SD Gothic Neo"', 'sans-serif'],
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Apple SD Gothic Neo"', '"Noto Sans KR"', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'gold-grad': 'linear-gradient(135deg,#FF5A4E 0%,#EE3030 55%,#D92424 100%)',
      },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(14px)' }, '100%': { opacity: '1', transform: 'none' } },
        curtainL: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-102%)' } },
        curtainR: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(102%)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        sway: { '0%,100%': { transform: 'rotate(-14deg)' }, '50%': { transform: 'rotate(14deg)' } },
        bar: { '0%,100%': { transform: 'scaleY(.3)' }, '50%': { transform: 'scaleY(1)' } },
        hop: { '0%,100%': { transform: 'translateY(0) rotate(-2deg)' }, '50%': { transform: 'translateY(-14px) rotate(2deg)' } },
      },
      animation: {
        rise: 'rise .6s cubic-bezier(.2,.7,.2,1) both',
        curtainL: 'curtainL 1.4s cubic-bezier(.7,0,.2,1) .3s forwards',
        curtainR: 'curtainR 1.4s cubic-bezier(.7,0,.2,1) .3s forwards',
        shimmer: 'shimmer 3s linear infinite',
        sway: 'sway 4s ease-in-out infinite',
        bar: 'bar 1s ease-in-out infinite',
        hop: 'hop 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
