/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Barlow_400Regular'],
        'sans-medium': ['Barlow_500Medium'],
        'sans-semibold': ['Barlow_600SemiBold'],
        'sans-bold': ['Barlow_700Bold'],
        num: ['BarlowCondensed_400Regular'],
        'num-medium': ['BarlowCondensed_500Medium'],
        'num-semibold': ['BarlowCondensed_600SemiBold'],
        'num-bold': ['BarlowCondensed_700Bold'],
      },
      colors: {
        // Paleta del "Marcador" — claro
        paper: '#F6F5F1',
        card: '#FFFFFF',
        ink: {
          DEFAULT: '#16181D',
          2: '#4A4C52',
        },
        muted: '#76756E',
        line: {
          DEFAULT: '#E2DFD6',
          2: '#EDEBE4',
        },
        leader: '#C9C5B9',
        'leader-soft': '#D3D0C6',
        volt: {
          DEFAULT: '#C6F432',
          ink: '#3D5200',
          soft: '#EEF9C8',
        },
        protein: '#E8664A',
        carbs: '#E3A21A',
        fat: '#237A84',
        danger: {
          DEFAULT: '#C2412D',
          soft: '#FBE3DD',
          ink: '#7A2414',
        },
        // Superficie oscura del marcador
        night: {
          text: '#C9CACD',
          muted: '#A9ABB0',
          track: '#33363D',
          rule: '#2A2D33',
          panel: '#22252B',
        },
        // Paleta oscura (nueva — dark mode)
        dark: {
          bg: '#16181D',
          card: '#22252B',
          ink: '#F6F5F1',
          'ink-2': '#C9CACD',
          muted: '#A9ABB0',
          line: '#2A2D33',
          'line-2': '#33363D',
        },
      },
    },
  },
  plugins: [],
};
