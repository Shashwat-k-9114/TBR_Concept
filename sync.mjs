// Copies the cinematic build into the Next.js app's public/ folder. The root rewrite in next.config.ts serves it at "/".
import { cpSync, rmSync, copyFileSync } from "node:fs";
const dirs = ["assets", "type", "env", "partners", "venue", "logo", "tex"];
for (const dir of dirs) {
  rmSync(`../public/${dir}`, { recursive: true, force: true });
  cpSync(`dist/${dir}`, `../public/${dir}`, { recursive: true });
}
// leftovers from the earlier panorama version
for (const old of ["photos", "models"]) rmSync(`../public/${old}`, { recursive: true, force: true });
for (const f of ["og.jpg", "llms.txt", "site.webmanifest"]) copyFileSync(`dist/${f}`, `../public/${f}`);
copyFileSync("dist/index.html", "../public/home.html");
console.log(`synced → public/home.html + ${dirs.join(", ")}`);
