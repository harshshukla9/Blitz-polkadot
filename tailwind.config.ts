import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
      colors: {
        "dot-pink": "#E6007A",
        "dot-dark": "#0e0715",
        "dot-purple": "#552BBF",
        "dot-light": "#F7F3FD",
      },
      fontFamily: {
        unbounded: ["Unbounded", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
