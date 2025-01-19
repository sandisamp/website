export default {
  darkMode: "class", // Enable class-based dark mode
  content: ["./views/**/*.html"],
  theme: {
    extend: {
      colors: {
        light: {
          bg: "#fdfcfd",
          primary: "#4b046c",
          secondary: "#c3a7d2",
          text: "#080808",
          accent: "#a96ec4",
        },
        dark: {
          bg: "#030203",
          primary: "#da93fb",
          secondary: "#492d58",
          text: "#f7f7f7",
          accent: "#763b91",
        },
      },
    },
  },
  plugins: [],
};
