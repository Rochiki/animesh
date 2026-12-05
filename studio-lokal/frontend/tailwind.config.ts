import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: "#0B0F19",
          surface: "#121829",
          card: "#1A2238",
          border: "#26314D",
          accent: "#6366F1",
          warm: "#F59E0B",
        },
      },
    },
  },
  plugins: [],
};

export default config;
