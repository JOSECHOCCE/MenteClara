/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        campus: {
          teal: {
            50: "#f0fdfa",
            100: "#ccfbf1",
            500: "#14b8a6",
            600: "#0d9488",
            700: "#0f766e",
            900: "#134e4a",
          },
          slate: {
            50: "#f8fafc",
            100: "#f1f5f9",
            700: "#334155",
            900: "#0f172a",
          },
          crisis: {
            50: "#fff1f2",
            600: "#e11d48",
            700: "#be123c",
            900: "#881337",
          },
        },
      },
    },
  },
  plugins: [],
};
