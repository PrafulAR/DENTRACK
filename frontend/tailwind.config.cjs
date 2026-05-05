/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#0F172A",
        accent: "#38BDF8",
        accentSoft: "#0ea5e9",
        card: "#020617"
      }
    }
  },
  plugins: []
};


