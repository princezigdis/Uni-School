/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('../../packages/ui/preset.cjs')],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
};
