/** Swap edited copy into the static cinematic homepage. Only elements that were edited are touched; the rest of the file is served byte for byte. */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Same light formatting as the React pages: *gold italic*, **bold**, line breaks. */
export function richHtml(s: string): string {
  return s.split("\n").map((line) => esc(line).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>")).join("<br>");
}

const safeHref = (u: string) => (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(u.trim()) ? u.trim() : null);

export function applyCopy(html: string, edits: Record<string, unknown>): string {
  let out = html;
  for (const [key, raw] of Object.entries(edits)) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const isHref = key.endsWith("@href"), k = isHref ? key.slice(0, -5) : key;
    const marker = `data-cms="${k}"`;
    const at = out.indexOf(marker);
    if (at < 0) continue;
    const tagStart = out.lastIndexOf("<", at), tagEnd = out.indexOf(">", at);
    const tag = /^<([a-z0-9]+)/i.exec(out.slice(tagStart, tagStart + 20))?.[1];
    if (!tag || tagEnd < 0) continue;
    if (isHref) {
      const href = safeHref(raw);
      if (!href) continue;
      const open = out.slice(tagStart, tagEnd + 1);
      const next = /\shref="[^"]*"/.test(open) ? open.replace(/\shref="[^"]*"/, ` href="${esc(href)}"`) : open.replace(/>$/, ` href="${esc(href)}">`);
      out = out.slice(0, tagStart) + next + out.slice(tagEnd + 1);
      continue;
    }
    // Find the matching close tag, counting nested elements of the same name.
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
    re.lastIndex = tagEnd + 1;
    let depth = 1, m: RegExpExecArray | null, close = -1;
    while ((m = re.exec(out))) { depth += m[1] ? -1 : 1; if (!depth) { close = m.index; break; } }
    if (close < 0) continue;
    out = out.slice(0, tagEnd + 1) + richHtml(raw.trim()) + out.slice(close);
  }
  return out;
}
