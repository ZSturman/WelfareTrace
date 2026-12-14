/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: '#0b1020',
          soft: '#11172e',
          panel: '#161d38',
        },
        ink: {
          DEFAULT: '#e6ecff',
          dim: '#9aa3c7',
          muted: '#6b7396',
        },
        accent: {
          DEFAULT: '#7aa2ff',
          warn: '#f5a524',
          danger: '#f25f5c',
          ok: '#5ec88c',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
