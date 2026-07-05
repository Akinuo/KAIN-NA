/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg:          '#0C0D0F',
        surface:     '#17191D',
        surface2:    '#1E2025',
        accent:      '#E8622A',
        'accent-dim':'rgba(232,98,42,0.12)',
        // Ratings/quality signals get their own hue so they read as distinct
        // from the orange brand/CTA accent instead of everything competing
        // for attention in one color.
        gold:        '#E8B34A',
        'gold-dim':  'rgba(232,179,74,0.14)',
        t1:          '#EFEFED',
        t2:          '#6B6C70',
        t3:          '#3E4047',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        // Reserved for titles, spot names, and the wordmark — kept out of
        // dense UI/data text so it stays a deliberate accent, not the default.
        display: ['"Bricolage Grotesque"', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
