// Inlines the Vite build into one HTML file for Apps Script HTML Service.
// The script is base64 encoded because HTML Service can corrupt "//" inside minified code.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const assets = new URL("../dist/assets/", import.meta.url);
const read = (ext) => {
  const files = readdirSync(assets).filter((f) => f.endsWith(ext));
  if (files.length !== 1) throw new Error(`Expected one ${ext} file, found ${files.length}`);
  return readFileSync(new URL(files[0], assets));
};

writeFileSync(
  new URL("../apps-script/index.html", import.meta.url),
  `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><style>${read(".css")}</style></head>
<body><div id="root"></div>
<script>
const script = document.createElement("script");
script.type = "module";
script.textContent = new TextDecoder().decode(Uint8Array.from(atob("${read(".js").toString("base64")}"), (c) => c.charCodeAt(0)));
document.body.append(script);
</script>
</body>
</html>
`,
);
