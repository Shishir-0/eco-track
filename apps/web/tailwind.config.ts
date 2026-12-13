import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './hooks/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        emerald: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
          800: '#065F46',
          900: '#064E3B',
        },
        forest: {
          500: '#166534',
          600: '#14532D',
          700: '#0F3D22',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          canvas: '#F8FAF8',
          muted: '#F1F5F2',
          border: '#E2E8E4',
        },
        ink: {
          DEFAULT: '#111815',
          secondary: '#3F4D46',
          muted: '#64746B',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 24, 21, 0.04), 0 1px 3px rgba(17, 24, 21, 0.05)',
        elevated: '0 8px 24px -4px rgba(17, 24, 21, 0.08)',
      },
    },
  },
  plugins: [],
};

export default config;
