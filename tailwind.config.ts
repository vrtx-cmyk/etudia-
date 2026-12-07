import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        app: {
          bg: '#F7F7F8',
          desktop: '#ECECEE',
          ink: '#111111',
          muted: '#6B6B6B',
          border: '#ECECEC',
          pill: '#EFEFF0',
          amber: '#F5A623',
          cream: '#FBF3E4',
        },
        subject: {
          maths: '#1F9D55',
          physique: '#2F7BE5',
          francais: '#8B5CF6',
          anglais: '#F08A24',
          svt: '#1F9D55',
          autre: '#6B6B6B',
        },
      },
      borderRadius: {
        card: '18px',
        hero: '22px',
      },
    },
  },
  plugins: [],
} satisfies Config;
