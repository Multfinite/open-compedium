import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const json = (path) =>
  JSON.stringify(JSON.parse(readFileSync(new URL(path, root), "utf8"))).replace(
    /</g,
    "\\u003c",
  );
const path = new URL("index.html", root);
const block = `<!-- FALLBACK:START -->\n    <script type="application/json" id="config-fallback">${json("data/site.config.json")}</script>\n    <script type="application/json" id="content-fallback">${json("data/content.json")}</script>\n    <!-- FALLBACK:END -->`;
const html = readFileSync(path, "utf8").replace(
  /<!-- FALLBACK:START -->[\s\S]*?<!-- FALLBACK:END -->/,
  block,
);
writeFileSync(path, html);
console.log("Updated JSON fallbacks in " + fileURLToPath(path));
