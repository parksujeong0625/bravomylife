import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0B0A09', 2: '#131110', 3: '#1C1916', line: '#2A2520' },
        gold: { DEFAULT: '#D4AF37', light: '#F1D78A', deep: '#9C7A1E', dim: '#6B5A2E' },
        ivory: { DEFAULT: '#F5EEDC', dim: '#B8AE98', mute: '#7D7566' },
        velvet: '#5A0F14',
      },
      fontFamily: {
        display: ['"Playfair Display"', '"Noto Serif KR"', '"Noto Serif JP"', 'serif'],
        serif: ['"Noto Serif KR"', '"Noto Serif JP"', '"Playfair Display"', 'serif'],
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Apple SD Gothic Neo"', 'Pretendard', '"Noto Sans KR"', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'gold-grad': 'linear-gradient(135deg,#F1D78A 0%,#D4AF37 45%,#9C7A1E 100%)',
      },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(14px)' }, '100%': { opacity: '1', transform: 'none' } },
        curtainL: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-102%)' } },
        curtainR: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(102%)' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        sway: { '0%,100%': { transform: 'rotate(-14deg)' }, '50%': { transform: 'rotate(14deg)' } },
        bar: { '0%,100%': { transform: 'scaleY(.3)' }, '50%': { transform: 'scaleY(1)' } },
      },
      animation: {
        rise: 'rise .6s cubic-bezier(.2,.7,.2,1) both',
        curtainL: 'curtainL 1.4s cubic-bezier(.7,0,.2,1) .3s forwards',
        curtainR: 'curtainR 1.4s cubic-bezier(.7,0,.2,1) .3s forwards',
        shimmer: 'shimmer 3s linear infinite',
        sway: 'sway 4s ease-in-out infinite',
        bar: 'bar 1s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
