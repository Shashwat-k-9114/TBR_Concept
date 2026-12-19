// Builds the cinematic home and copies it into the Next.js app's public folder.
// next.config.ts rewrites "/" to "/home.html". Run: cd cinematic && npm install && node sync.mjs
import { execSync } from "node:child_process";
import { cpSync, copyFileSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";

execSync("node build.mjs", { stdio: "inherit" });
const PUB = "../public";
// Hashed bundles: clear the old ones so stale files don't pile up.
rmSync(`${PUB}/assets`, { recursive: true, force: true });
for (const dir of ["assets", "type", "env", "venue", "logo", "tex"]) cpSync(`dist/${dir}`, `${PUB}/${dir}`, { recursive: true });
cpSync("dist/partners", `${PUB}/partners`, { recursive: true }); // .webp next to the site's .png logos; names don't collide
for (const f of ["llms.txt", "og.jpg", "site.webmanifest"]) if (existsSync(`dist/${f}`)) copyFileSync(`dist/${f}`, `${PUB}/${f}`);
// favicon.ico / apple-icon.png / robots / sitemap come from the Next app (src/app); copying them would conflict.

let html = readFileSync("dist/index.html", "utf8");
// Site-internal links become relative so previews and production both stay on their own host.
const [head, body] = html.split("<body>");
html = head + "<body>" + body.replaceAll('href="https://www.thebelievingroom.com/', 'href="/');
writeFileSync(`${PUB}/home.html`, html);
console.log("synced home.html and assets into ../public");
// Refresh the admin's list of editable homepage text and the embedded copy the server serves.
execSync("node ../scripts/site-registry.mjs", { stdio: "inherit" });
