import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";

// Inline the same React/OpenUI renderer for a double-clickable sample.
// No gateway, development server or API key is needed to open this file.
const result = await build({
  mode: "sample",
  configFile: false,
  logLevel: "error",
  base: "./",
  build: {
    write: false, modulePreload: false, assetsInlineLimit: 4_000_000,
    rollupOptions: {output: {inlineDynamicImports:true}},
  },
});
const javascript = result.output.find(o=>o.type==="chunk" && o.isEntry).code;
const css = result.output.find(o=>o.fileName.endsWith(".css")).source;
const html = (await readFile("index.html","utf8"))
  .replace("</head>",()=>"<style>"+css+"</style></head>")
  .replace(/<script type="module".*?<\/script>/,()=>'<script type="module">'+javascript.replace(/<\/script/gi,"<\\/script")+"</script>");
if (!html.includes("data:image/png;base64,") || /THESYS_API_KEY|<script[^>]+src=/.test(html)) throw new Error("Unexpected sample bundle");
await writeFile("LightMatch - Sample.html",html);
console.log("Created LightMatch - Sample.html");

