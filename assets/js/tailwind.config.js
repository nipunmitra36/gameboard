/* Shared Tailwind (Play CDN) theme. Loaded right after the Tailwind CDN script. */
tailwind.config = {
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#00004a',
          900: '#00005e',
          800: '#000082',
          700: '#000096',
          600: '#07078b',
          500: '#0909b4',
        },
        neon: { DEFAULT: '#ffff01', 400: '#ffff5c', 500: '#ffff01', 600: '#e0e000' },
        volt: { DEFAULT: '#3132fe', 400: '#7373ff', 500: '#3132fe', 600: '#2424e6' },
        pink: '#ff0082',
        muted: '#dcdcff',
        subtle: '#b4b4ee',
        danger: '#ff0082',
        warn: '#ffb547',
      },
      fontFamily: {
        display: ['Barlow Condensed', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      maxWidth: { site: '1240px' },
    },
  },
};
