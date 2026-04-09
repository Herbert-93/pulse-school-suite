/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Sora"', 'sans-serif'],
        body: ['"DM Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        brand: {
          50:  '#eef6ff',
          100: '#d9ebff',
          200: '#bbdaff',
          300: '#8ec2ff',
          400: '#59a0ff',
          500: '#2d7aff',
          600: '#1558f5',
          700: '#0e42e1',
          800: '#1237b6',
          900: '#14338f',
          950: '#0f2057',
        },
        surface: {
          0:   '#ffffff',
          50:  '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
        },
        ink: {
          900: '#0f172a',
          700: '#334155',
          500: '#64748b',
          300: '#94a3b8',
        },
        success: { 50:'#f0fdf4', 500:'#22c55e', 700:'#15803d' },
        warning: { 50:'#fffbeb', 500:'#f59e0b', 700:'#b45309' },
        danger:  { 50:'#fef2f2', 500:'#ef4444', 700:'#b91c1c' },
        violet:  { 50:'#f5f3ff', 500:'#8b5cf6', 700:'#6d28d9' },
        amber:   { 50:'#fffbeb', 500:'#f59e0b' },
      },
      boxShadow: {
        'soft':  '0 2px 8px 0 rgba(15,32,87,0.06)',
        'card':  '0 4px 24px 0 rgba(15,32,87,0.08)',
        'pop':   '0 8px 40px 0 rgba(15,32,87,0.14)',
      },
      borderRadius: {
        xl2: '1rem',
        xl3: '1.5rem',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.35s ease-out',
        'pulse-slow': 'pulse 3s infinite',
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
}
