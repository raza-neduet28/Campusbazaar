/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff9f4',
          100: '#d8f1e3',
          200: '#b3e2ca',
          300: '#82cca9',
          400: '#4faf84',
          500: '#2c9367',
          600: '#1d7652',
          700: '#185e43',
          800: '#164b37',
          900: '#133e2f',
          950: '#09231a',
        },
        saffron: {
          50: '#fffaeb',
          100: '#fef0c7',
          200: '#fde08a',
          300: '#fcc94d',
          400: '#fbb424',
          500: '#f59e0b',
          600: '#d97a06',
          700: '#b45609',
          800: '#92430e',
          900: '#78380f',
        },
        ink: {
          50: '#f6f7f6',
          100: '#e8eae9',
          200: '#d1d6d3',
          300: '#adb6b1',
          400: '#7f8c85',
          500: '#5f6d65',
          600: '#4a5650',
          700: '#3c4641',
          800: '#27302c',
          900: '#18201c',
          950: '#0d1310',
        },
        cream: {
          50: '#ffffff',
          100: '#ffffff',
          200: '#ffffff',
          300: '#ffffff',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', 'Arial', 'Helvetica', 'sans-serif'],
        'open-sans': ['"Open Sans Variable"', '"Open Sans"', 'Arial', 'Helvetica', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 40, 30, 0.04), 0 10px 30px -12px rgba(16, 40, 30, 0.14)',
        'card-hover': '0 2px 4px rgba(16, 40, 30, 0.06), 0 22px 40px -16px rgba(16, 40, 30, 0.24)',
        soft: '0 8px 30px -12px rgba(16, 40, 30, 0.18)',
        nav: '0 -10px 30px -18px rgba(16, 40, 30, 0.28)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'toast-in': {
          from: { opacity: '0', transform: 'translateY(-10px) scale(0.97)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.25s ease-out both',
        'slide-up': 'slide-up 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'toast-in': 'toast-in 0.25s cubic-bezier(0.22, 1, 0.36, 1) both',
        'scale-in': 'scale-in 0.2s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
