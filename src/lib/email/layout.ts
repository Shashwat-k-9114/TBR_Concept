/**
 * Branded, email-client-safe HTML. Tables and inline styles only (Gmail, Outlook and Apple Mail strip <style> and flexbox).
 * Palette mirrors the site: aubergine stage, ivory type, champagne-gold accents.
 */
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.thebelievingroom.com").replace(/\/$/, "");
const C = { stage: "#160f1c", panel: "#211828", ivory: "#f6f1e9", dim: "#c9bfb2", gold: "#cbae76", line: "#3a2e42" };

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type Block =
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "facts"; rows: [string, string][] }
  | { t: "button"; label: string; href: string }
  | { t: "qr"; code: string; caption?: string }
  | { t: "quote"; text: string }
  | { t: "list"; items: string[] }
  | { t: "html"; html: string }
  | { t: "rule" };

function block(b: Block): string {
  switch (b.t) {
    case "p":
      return `<p style="margin:0 0 16px;font:16px/1.65 Georgia,'Times New Roman',serif;color:${C.ivory}">${esc(b.text).replace(/\n/g, "<br>")}</p>`;
    case "h":
      return `<h2 style="margin:28px 0 12px;font:600 13px/1.3 Helvetica,Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:${C.gold}">${esc(b.text)}</h2>`;
    case "facts":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;border-top:1px solid ${C.line}">${b.rows
        .map(([k, v]) => `<tr><td style="padding:11px 12px 11px 0;border-bottom:1px solid ${C.line};font:13px/1.4 Helvetica,Arial,sans-serif;color:${C.dim};width:38%;vertical-align:top">${esc(k)}</td><td style="padding:11px 0;border-bottom:1px solid ${C.line};font:15px/1.45 Helvetica,Arial,sans-serif;color:${C.ivory};vertical-align:top">${esc(v)}</td></tr>`)
        .join("")}</table>`;
    case "button":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:999px;background:${C.gold}"><a href="${esc(b.href)}" style="display:inline-block;padding:14px 28px;font:600 15px/1 Helvetica,Arial,sans-serif;color:${C.stage};text-decoration:none;border-radius:999px">${esc(b.label)}</a></td></tr></table>`;
    case "qr":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:${C.ivory};padding:14px;border-radius:14px"><img src="${SITE}/api/ticket/${esc(b.code)}/qr" width="180" height="180" alt="Your entry QR code" style="display:block;width:180px;height:180px"></td></tr></table>${b.caption ? `<p style="margin:-14px 0 22px;font:12px/1.5 Helvetica,Arial,sans-serif;color:${C.dim}">${esc(b.caption)}</p>` : ""}`;
    case "quote":
      return `<p style="margin:8px 0 20px;padding:4px 0 4px 16px;border-left:2px solid ${C.gold};font:italic 17px/1.6 Georgia,serif;color:${C.ivory}">${esc(b.text)}</p>`;
    case "list":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px">${b.items.map((i) => `<tr><td style="padding:4px 10px 4px 0;color:${C.gold};font:15px/1.6 Helvetica,Arial,sans-serif;vertical-align:top">·</td><td style="padding:4px 0;font:15px/1.6 Helvetica,Arial,sans-serif;color:${C.ivory}">${esc(i)}</td></tr>`).join("")}</table>`;
    case "html":
      return `<div style="font:16px/1.65 Georgia,serif;color:${C.ivory}">${b.html}</div>`;
    case "rule":
      return `<hr style="border:0;border-top:1px solid ${C.line};margin:24px 0">`;
  }
}

export function renderEmail(opts: { preheader: string; eyebrow: string; title: string; blocks: Block[]; unsubscribeUrl?: string; signoff?: boolean }): { html: string; text: string } {
  const body = opts.blocks.map(block).join("\n");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(opts.title)}</title></head>
<body style="margin:0;padding:0;background:${C.stage};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.stage}"><tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
<tr><td style="padding:0 6px 22px"><a href="${SITE}" style="text-decoration:none"><img src="${SITE}/brand/show-wordmark-704.jpg" width="200" alt="The Believing Room" style="display:block;width:200px;height:auto;border:0"></a></td></tr>
<tr><td style="background:${C.panel};border:1px solid ${C.line};border-radius:20px;padding:36px 32px">
<p style="margin:0 0 10px;font:600 11px/1 Helvetica,Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:${C.gold}">${esc(opts.eyebrow)}</p>
<h1 style="margin:0 0 22px;font:400 30px/1.2 Georgia,'Times New Roman',serif;color:${C.ivory}">${esc(opts.title)}</h1>
${body}
${opts.signoff === false ? "" : `<p style="margin:26px 0 0;font:15px/1.6 Georgia,serif;color:${C.dim}">With belief,<br><span style="color:${C.ivory}">The Believing Room Team</span></p>`}
</td></tr>
<tr><td style="padding:22px 8px;font:12px/1.6 Helvetica,Arial,sans-serif;color:#8d8194;text-align:center">
Where Opportunity Meets Belief.<br><a href="${SITE}" style="color:${C.gold};text-decoration:none">thebelievingroom.com</a> &nbsp;·&nbsp; <a href="mailto:connect@thebelievingroom.com" style="color:${C.gold};text-decoration:none">connect@thebelievingroom.com</a>
${opts.unsubscribeUrl ? `<br><a href="${esc(opts.unsubscribeUrl)}" style="color:#8d8194">Unsubscribe from updates</a>` : ""}
</td></tr></table></td></tr></table></body></html>`;

  const text = [
    opts.title,
    "",
    ...opts.blocks.flatMap((b) => {
      switch (b.t) {
        case "p": case "quote": return [b.text, ""];
        case "h": return [b.text.toUpperCase()];
        case "facts": return [...b.rows.map(([k, v]) => `${k}: ${v}`), ""];
        case "button": return [`${b.label}: ${b.href}`, ""];
        case "qr": return [`Ticket code: ${b.code}`, ""];
        case "list": return [...b.items.map((i) => `- ${i}`), ""];
        case "html": return [b.html.replace(/<[^>]+>/g, ""), ""];
        case "rule": return ["---"];
      }
    }),
    opts.signoff === false ? "" : "With belief,\nThe Believing Room Team",
    "",
    SITE,
    opts.unsubscribeUrl ? `Unsubscribe: ${opts.unsubscribeUrl}` : "",
  ].join("\n");
  return { html, text };
}

export const siteUrl = SITE;
