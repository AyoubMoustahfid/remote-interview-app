/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {},
  },
  plugins: [
    require("daisyui"),
  ],
  daisyui: {
    themes: [
      "light",
      "dark",
      {
        ultramarine: {
          "primary": "#373fff",
          "primary-content": "#ffffff",
          "secondary": "#0000ff",
          "secondary-content": "#ffffff",
          "accent": "#707eff",
          "accent-content": "#ffffff",
          "neutral": "#0002da",
          "neutral-content": "#ffffff",
          "base-100": "#f0f3ff",
          "base-200": "#e4e9ff",
          "base-300": "#ccd5ff",
          "base-content": "#000000",
          "info": "#a4b2ff",
          "success": "#373fff",
          "warning": "#707eff",
          "error": "#ff0000",
        },
      },
    ],
  },
};
