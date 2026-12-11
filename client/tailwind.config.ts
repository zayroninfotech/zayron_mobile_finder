// Tailwind CSS configuration
// https://tailwindcss.com/docs/configuration

import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // User panel colors
        user: {
          primary: '#3B82F6',
          secondary: '#64748B',
        },
        // SuperAdmin panel colors
        superadmin: {
          primary: '#F59E0B',
          gold: '#FBBF24',
          dark: '#1F2937',
        },
      },
    },
  },
  plugins: [],
}

export default config
