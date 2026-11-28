// Inline the game into one publish/index.html and copy the painted assets beside it.
import esbuild from "esbuild";
import fs from "fs";
import path from "path";

const root = process.cwd();
const outDir = path.join(root, "publish");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  absWorkingDir: root,
  entryPoints: ["src/main.js"],
  bundle: true,
  format: "iife",
  target: ["es2020"],
  outfile: path.join(outDir, "game.js"),
  minify: false,
  legalComments: "none",
});

const js = fs.readFileSync(path.join(outDir, "game.js"), "utf8");
const css = fs.readFileSync(path.join(root, "src/styles.css"), "utf8");
fs.rmSync(path.join(outDir, "game.js"));
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#bfe6ff">
<title>Whistle Stop Academy</title>
<link rel="icon" href="assets/ui/logo.webp">
<link rel="apple-touch-icon" href="assets/ui/apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Whistle Stop">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Andika:wght@400;700&family=Bitter:wght@800&family=Lilita+One&display=swap" rel="stylesheet">
<style>
${css}
</style>
</head>
<body>
<div id="app"></div>
<script>window.WSA_ASSET_BASE="assets/";</script>
<script>
${js}
</script>
</body>
</html>
`;

fs.writeFileSync(path.join(outDir, "index.html"), html);
fs.writeFileSync(path.join(outDir, "manifest.webmanifest"), `${JSON.stringify({
  name: "Whistle Stop Academy",
  short_name: "Whistle Stop",
  start_url: "./",
  display: "fullscreen",
  background_color: "#bfe6ff",
  theme_color: "#1b2747",
  icons: [{ src: "assets/ui/apple-touch-icon.png", sizes: "180x180", type: "image/png", purpose: "any" }],
}, null, 2)}\n`);
fs.cpSync(path.join(root, "assets"), path.join(outDir, "assets"), { recursive: true });
const bytes = fs.statSync(path.join(outDir, "index.html")).size;
const art = fs.readdirSync(path.join(outDir, "assets"), { recursive: true }).filter((name) => String(name).endsWith(".webp")).length;
console.log(`publish/index.html ${bytes} bytes, ${art} images`);
