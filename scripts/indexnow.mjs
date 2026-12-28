// Tells IndexNow search engines (Bing, Yandex, Seznam, Naver and others) that pages changed.
// Usage: node scripts/indexnow.mjs            -> every URL in the live sitemap
//        node scripts/indexnow.mjs /blog/a /faq -> only these paths
// The key file lives at public/<key>.txt so engines can verify we own the host.
const HOST = "www.thebelievingroom.com";
const KEY = "3fddcf4104c1793cc0c48157250b53ee";

const paths = process.argv.slice(2);
let urls;
if (paths.length) urls = paths.map((p) => `https://${HOST}${p.startsWith("/") ? p : `/${p}`}`);
else {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
});
console.log(`indexnow: ${urls.length} urls -> HTTP ${res.status}`, (await res.text()).slice(0, 200));
