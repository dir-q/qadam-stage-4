/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#151a3a',
        muted: '#535c75',
        line: '#e3e6f0',
        brand: '#4b42dc',
        mint: '#0b8c81',
        mist: '#f6f7fc',
      },
      fontFamily: { sans: ['Onest Variable', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
