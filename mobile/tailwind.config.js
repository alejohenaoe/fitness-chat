/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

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
        // Paleta del "Marcador" en claro y oscuro: las cifras están en src/theme/colors.ts
        // y llegan como variables CSS desde la vista raíz (ThemeProvider).
        paper: v('paper'),
        card: v('card'),
        ink: { DEFAULT: v('ink'), 2: v('ink-2') },
        muted: v('muted'),
        line: { DEFAULT: v('line'), 2: v('line-2') },
        leader: v('leader'),
        'leader-soft': v('leader-soft'),
        volt: { DEFAULT: v('volt'), ink: v('volt-ink'), soft: v('volt-soft') },
        'on-volt': '#16181D',
        protein: v('protein'),
        carbs: v('carbs'),
        fat: v('fat'),
        danger: { DEFAULT: v('danger'), soft: v('danger-soft'), ink: v('danger-ink') },
        // Superficie oscura del marcador, la tarjeta de metas y los avisos
        night: {
          DEFAULT: v('night'),
          ink: v('night-ink'),
          text: v('night-text'),
          muted: v('night-muted'),
          icon: v('night-icon'),
          track: v('night-track'),
          rule: v('night-rule'),
        },
        skel: v('skel'),
      },
    },
  },
  plugins: [],
};
