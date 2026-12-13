/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {
    colors: { brand: {50:'#f0fdf4',100:'#dcfce7',200:'#bbf7d0',300:'#86efac',400:'#4ade80',500:'#22c55e',600:'#16a34a',700:'#15803d',800:'#166534',900:'#14532d',950:'#052e16'} },
    fontFamily: { sans: ['Inter','system-ui','Segoe UI','Roboto','sans-serif'] },
    boxShadow: { soft: '0 8px 30px rgba(21,101,52,.08)' }
  }},
  plugins: []
};
