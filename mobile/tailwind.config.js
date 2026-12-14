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
        secondary: '#AFB4BE',
        muted: '#959AA5',
        'brand-emerald': '#10B981',
        'brand-amber': '#F59E0B',
        'brand-crimson': '#F43F5E',
        'brand-accent': '#38BDF8',
      },
      fontFamily: {
        display: ['SpaceGrotesk_700Bold'],
        'display-semibold': ['SpaceGrotesk_600SemiBold'],
        'display-medium': ['SpaceGrotesk_500Medium'],
        sans: ['Inter_400Regular'],
        'sans-medium': ['Inter_500Medium'],
        'sans-semibold': ['Inter_600SemiBold'],
        'sans-bold': ['Inter_700Bold'],
        mono: ['JetBrainsMono_500Medium'],
        'mono-bold': ['JetBrainsMono_700Bold'],
      },
    },
  },
  plugins: [],
};
