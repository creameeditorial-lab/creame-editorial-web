import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://creameeditorial-lab.github.io",
  base: "/creame-editorial-web",
  output: "static",
  trailingSlash: "ignore",
  build: {
    format: "directory",
  },
});
