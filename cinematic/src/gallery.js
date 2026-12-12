// "From the room": published gallery photos and reels from the CMS (/api/public/home).
// Loaded only when the band is near the viewport, so it never competes with the 3D stage.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const set = (m, f) => m.variants.map((v) => `${esc(v[f])} ${v.w}w`).join(", ");
const near = (m, w) => (m.variants.find((v) => v.w >= w) || m.variants[m.variants.length - 1]).webp;

function picture(m, sizes) {
  return `<picture><source type="image/avif" srcset="${set(m, "avif")}" sizes="${sizes}"><img src="${esc(near(m, 960))}" srcset="${set(m, "webp")}" sizes="${sizes}" width="${m.width}" height="${m.height}" alt="${esc(m.alt)}" loading="lazy" decoding="async"${m.placeholder ? ` style="background-image:url(${esc(m.placeholder)})"` : ""}></picture>`;
}

function embed(s) {
  try {
    const u = new URL(s.url);
    if (s.platform === "youtube") {
      const id = u.hostname.includes("youtu.be") ? u.pathname.slice(1) : u.pathname.startsWith("/shorts/") ? u.pathname.split("/")[2] : u.searchParams.get("v");
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0` : null;
    }
    if (s.platform === "instagram") {
      const m = u.pathname.match(/\/(reel|p|tv)\/([^/]+)/);
      return m ? `https://www.instagram.com/${m[1]}/${m[2]}/embed` : null;
    }
  } catch { /* ignore */ }
  return null;
}

export async function mountGallery() {
  const grid = document.getElementById("galGrid");
  const reels = document.getElementById("galReels");
  if (!grid) return;
  let data;
  try {
    const r = await fetch("/api/public/home", { headers: { accept: "application/json" } });
    if (!r.ok) return;
    data = await r.json();
  } catch { return; }

  const photos = (data.gallery || []).slice(0, 9);
  if (photos.length) {
    grid.innerHTML = photos.map((p, i) => `<li class="gal-item${i === 0 ? " gal-lead" : ""}"><a href="/gallery" aria-label="${esc(p.caption || p.media.alt)} (open gallery)">${picture(p.media, i === 0 ? "(min-width: 900px) 50vw, 100vw" : "(min-width: 900px) 25vw, 50vw")}</a>${p.caption ? `<span class="gal-cap">${esc(p.caption)}</span>` : ""}</li>`).join("");
  }

  const items = (data.socials || []).slice(0, 10);
  if (items.length && reels) {
    reels.innerHTML = `<p class="kicker">Reels &amp; posts</p><div class="gal-strip">${items.map((s) => `
      <figure class="gal-reel" data-embed="${esc(embed(s) || "")}" data-url="${esc(s.url)}">
        <button type="button" aria-label="Play ${esc(s.title || s.format)} from ${esc(s.platform)}">
          ${s.thumb ? `<img src="${esc(near(s.thumb, 480))}" alt="" loading="lazy" decoding="async">` : ""}
          <span class="gal-reel-meta"><b>${esc(s.platform)} · ${esc(s.format)}</b>${s.title ? `<span>${esc(s.title)}</span>` : ""}</span>
          <i aria-hidden="true">▶</i>
        </button>
      </figure>`).join("")}</div>`;
    reels.hidden = false;
    reels.addEventListener("click", (e) => {
      const fig = e.target.closest(".gal-reel");
      if (!fig) return;
      const src = fig.dataset.embed;
      if (!src) { window.open(fig.dataset.url, "_blank", "noopener"); return; }
      fig.innerHTML = `<iframe src="${src}" title="Reel" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
    });
  }

  const s1 = data.season01;
  if (s1) {
    document.querySelectorAll("#season-01 [data-count]").forEach((dd) => {
      const label = dd.previousElementSibling?.textContent || "";
      const v = /pitched/i.test(label) ? s1.pitched : /selected/i.test(label) ? s1.selected : /recruiters/i.test(label) ? s1.recruiters : null;
      if (v != null && Number(dd.dataset.count) !== v) { dd.dataset.count = v; dd.textContent = v; }
    });
  }
}
