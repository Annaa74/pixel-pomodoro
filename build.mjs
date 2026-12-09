import { cp, mkdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";

const output = "dist";
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const animatedFiles = ["animated.gif", ...Array.from({ length: 20 }, (_, index) => `animated${index + 1}.gif`)];
const musicFiles = ["music.mp3", ...Array.from({ length: 19 }, (_, index) => `music${index + 1}.mp3`)];

for (const file of [
  "index.html", "style.css", "script.js", "manifest.json", "sw.js", "robots.txt", "sitemap.xml",
  "favicon.svg", "favicon.ico", "favicon-32x32.png", "apple-icon.png", "android-icon-192x192.png", "og-cover.png",
  "alarm1.wav", ...animatedFiles, ...musicFiles
]) {
  await cp(file, join(output, file));
}
await cp("assets/scenes", join(output, "assets/scenes"), { recursive: true });

const totalBytes = (await Promise.all([
  "index.html", "style.css", "script.js", "manifest.json", "sw.js", "favicon.svg", "favicon.ico", "favicon-32x32.png", "apple-icon.png", "android-icon-192x192.png", "og-cover.png", "alarm1.wav", ...animatedFiles, ...musicFiles
].map(async (file) => (await stat(join(output, file))).size))).reduce((sum, size) => sum + size, 0);
console.log(`Built ${output}/ with optimized scenes (${(totalBytes / 1024 / 1024).toFixed(2)} MB before scene assets).`);
