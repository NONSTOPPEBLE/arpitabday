import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/arpitabday/" : "/",
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/private-media/**",
        "**/private-data/**",
        "**/server/**",
        "**/server.js",
      ],
    },
  },
  preview: {
    host: "127.0.0.1",
  },
});
