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
        canvas: '#0A0B0D',
        surface: '#131417',
        'surface-elevated': '#1B1D22',
        'surface-subtle': '#0E1013',
        hairline: '#1F2127',
        'hairline-bright': '#2A2D35',
        primary: '#F5F6F8',
        secondary: '#8E929B',
        muted: '#636770',
        'brand-emerald': '#10B981',
        'brand-amber': '#F59E0B',
        'brand-crimson': '#F43F5E',
        'brand-accent': '#38BDF8',
      },
      fontFamily: {
        display: ['Inter_700Bold'],
        'display-semibold': ['Inter_600SemiBold'],
        'display-medium': ['Inter_500Medium'],
        sans: ['Inter_400Regular'],
        'sans-medium': ['Inter_500Medium'],
        'sans-semibold': ['Inter_600SemiBold'],
        'sans-bold': ['Inter_700Bold'],
        mono: ['Inter_500Medium'],
        'mono-bold': ['Inter_600SemiBold'],
      },
    },
  },
  plugins: [],
};
