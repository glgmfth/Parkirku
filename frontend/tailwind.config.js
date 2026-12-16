/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#fff4f0',
          100: '#ffe5db',
          200: '#ffc9b6',
          300: '#ffa385',
          400: '#ff7547',
          500: '#fd5426',
          600: '#e83a0d',
          700: '#bf2c0a',
          800: '#98270f',
          900: '#7c2512',
          950: '#430e05',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(28 25 23 / 0.05), 0 8px 24px -8px rgb(28 25 23 / 0.14)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
