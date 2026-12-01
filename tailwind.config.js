/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        parchment: { DEFAULT: '#FAF6F0', 50: '#FDFBF7', 100: '#FAF6F0', 200: '#F2EADD', 300: '#E7DAC3', 400: '#D6C3A1' },
        navy: { DEFAULT: '#1E293B', 50: '#F1F4F9', 100: '#E2E8F0', 300: '#94A3B8', 500: '#475569', 700: '#334155', 800: '#1E293B', 900: '#0F172A' },
        bronze: { DEFAULT: '#B45309', light: '#D97706', pale: '#FDF3E1', dark: '#8A3F07' },
        ink: '#2B2118',
      },
      fontFamily: {
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        crest: ['Cinzel', '"Playfair Display"', 'serif'],
        sans: ['Inter', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(43,33,24,.06), 0 4px 14px rgba(43,33,24,.07)',
        lift: '0 8px 28px rgba(43,33,24,.16)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } },
        pop: { '0%': { transform: 'scale(.96)' }, '60%': { transform: 'scale(1.03)' }, '100%': { transform: 'scale(1)' } },
        'slide-up': { from: { opacity: 0, transform: 'translateY(24px)' }, to: { opacity: 1, transform: 'none' } },
        shake: { '0%,100%': { transform: 'translateX(0)' }, '25%': { transform: 'translateX(-5px)' }, '75%': { transform: 'translateX(5px)' } },
      },
      animation: { 'fade-in': 'fade-in .25s ease-out', pop: 'pop .3s ease-out', shake: 'shake .3s ease-in-out', 'slide-up': 'slide-up .22s ease-out' },
    },
  },
  plugins: [],
};
