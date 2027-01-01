import { type BuildOptions, defineConfig, type Plugin } from "vite";

/** `npm run build:artifact`: the whole playground as one HTML file that loads nothing. */
function singleFile(): Plugin {
  return {
    name: "single-file",
    enforce: "post",
    generateBundle(_options, bundle) {
      let css = "";
      let js = "";
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === "chunk") js += file.code;
        else if (name.endsWith(".css")) css += String(file.source);
        else continue;
        delete bundle[name];
      }
      const page = bundle["index.html"];
      if (page?.type !== "asset") throw new Error("index.html is missing from the bundle");
      page.source = String(page.source)
        .replace(/<script type="module"[^>]*><\/script>|<link rel="stylesheet"[^>]*>/g, "")
        .replace("</head>", () => `<style>${css}</style></head>`)
        .replace("</body>", () => `<script type="module">${js.replaceAll("</script", "<\\/script")}</script></body>`);
    },
  };
}

/** `npm run build:module`: what a host app embeds. Three.js is inside, so it needs nothing else. */
const embeddable: BuildOptions = {
  outDir: "avatars/orb",
  emptyOutDir: false, // the previews and the readme live there too
  rolldownOptions: { output: { minify: true } }, // Vite leaves whitespace in ES modules unless told
  lib: { entry: "src/avatar/index.ts", formats: ["es"], fileName: () => "mount-avatar.js" },
};

export default defineConfig(({ mode }) => ({
  server: { port: 5199, strictPort: true, host: "localhost" },
  plugins: mode === "artifact" ? [singleFile()] : [],
  build: mode === "artifact" ? { outDir: "dist-artifact" } : mode === "module" ? embeddable : { rolldownOptions: { input: ["index.html", "spirit.html", "mage.html", "chibi.html"] } },
}));
