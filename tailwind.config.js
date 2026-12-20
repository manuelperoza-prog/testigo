/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        obsidian: {
          canvas: '#09090D',
          elevated: '#111117',
          hover: '#191922',
          text: '#F4F4F8',
          secondary: '#9A9AA8',
          muted: '#636372',
        },
        alabaster: {
          canvas: '#F7F7F9',
          elevated: '#FFFFFF',
          hover: '#ECECF1',
          text: '#0D0D12',
          secondary: '#525260',
          muted: '#828292',
        },
        violetBrand: {
          dark: '#8B5CF6',
          darkHover: '#A78BFA',
          light: '#6D28D9',
          lightHover: '#5B21B6',
        },
        critical: {
          dark: '#F43F5E',
          darkStrong: '#FB7185',
          light: '#E11D48',
          lightStrong: '#BE123C',
        },
      },
      fontFamily: {
        sans: ['PlusJakartaSans_400Regular'],
        'sans-semibold': ['PlusJakartaSans_600SemiBold'],
        'sans-bold': ['PlusJakartaSans_700Bold'],
        mono: ['JetBrainsMono_500Medium'],
        'mono-semibold': ['JetBrainsMono_600SemiBold'],
        dot: ['DotGothic16_400Regular'],
      },
    },
  },
  plugins: [],
};
