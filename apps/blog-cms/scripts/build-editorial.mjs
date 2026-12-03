import { build } from "esbuild";
import tailwind from "@tailwindcss/postcss";
import postcss from "postcss";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const localRequire = createRequire(import.meta.url);
const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const output = at("../.generated/editorial-assets.ts");

const [js, css] = await Promise.all([
  build({
    entryPoints: [at("../src/editorial-client.tsx")],
    bundle: true,
    write: false,
    minify: true,
    platform: "browser",
    format: "iife",
    target: "es2022",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@/lib/utils": at("../../../src/lib/utils.ts") },
    plugins: [{
      name: "shared-velora-react",
      setup(bundle) {
        bundle.onResolve({ filter: /^(react|react-dom|motion)(\/|$)/ }, ({ path }) => ({ path: localRequire.resolve(path) }));
      },
    }],
  }),
  readFile(at("../src/editorial.css"), "utf8").then((source) =>
    postcss([tailwind({ optimize: true })]).process(source, { from: at("../src/editorial.css") })),
]);

const assets = `export const editorialJs = ${JSON.stringify(js.outputFiles[0].text)};\nexport const editorialCss = ${JSON.stringify(css.css)};\n`;
await mkdir(at("../.generated"), { recursive: true });
if (await readFile(output, "utf8").catch(() => "") !== assets) {
  await writeFile(output, assets);
}
