/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        canvas: '#090B0F',
        surface: '#12161E',
        'surface-elevated': '#181E29',
        hairline: '#1F2633',
        primary: '#F3F6FA',
        secondary: '#8F9BB3',
        muted: '#5D687D',
        'brand-emerald': '#10B981',
        'brand-amber': '#F59E0B',
        'brand-crimson': '#EF4444',
        'brand-accent': '#38BDF8',
      },
    },
  },
  plugins: [],
};
