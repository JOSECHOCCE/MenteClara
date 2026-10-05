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
            200: "#e2e8f0",
            500: "#64748b",
            700: "#334155",
            900: "#0f172a",
          },
          crisis: {
            50: "#fff1f2",
            100: "#ffe4e6",
            600: "#e11d48",
            700: "#be123c",
            900: "#881337",
          },
          amber: {
            50: "#fffbeb",
            500: "#f59e0b",
            700: "#b45309",
          },
        },
      },
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "'Segoe UI'",
          "Roboto",
          "sans-serif",
        ],
      },
      borderRadius: {
        campus: "0.75rem",
      },
      minWidth: {
        desktop: "1024px",
      },
    },
  },
  plugins: [],
};
