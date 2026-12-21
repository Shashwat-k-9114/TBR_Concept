/**
 * Branded, email-client-safe HTML. Tables and inline styles only (Gmail, Outlook and Apple Mail strip <style> blocks,
 * flexbox and most positioning). Built like private-bank correspondence: a cinematic masthead, an engraved card with
 * gold hairlines, a centred title, generous space, and a seal at the signature.
 * Cinzel and EB Garamond load where the client allows web fonts (Apple Mail, iOS); everywhere else falls back to Georgia.
 */
import { brand } from "@/config/site";

const SITE = brand.url;
const C = {
  page: "#0b070e", card: "#120c16", well: "#191120", ivory: "#f6efe3", body: "#e6ddcf", dim: "#a99c8c", faint: "#7d7180",
  gold: "#cbae76", goldHi: "#f1dba4", goldLo: "#a77f3a", line: "#2b2130", edge: "#3a2d24",
};
const SERIF = "'EB Garamond',Garamond,Georgia,'Times New Roman',serif";
const DISPLAY = "Cinzel,'Trajan Pro',Georgia,'Times New Roman',serif";
const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif";

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type Block =
  | { t: "p"; text: string }
  | { t: "h"; text: string }
  | { t: "facts"; rows: [string, string][] }
  | { t: "button"; label: string; href: string }
  | { t: "code"; code: string; note?: string }
  | { t: "qr"; code: string; caption?: string }
  | { t: "quote"; text: string }
  | { t: "list"; items: string[] }
  | { t: "notice"; text: string }
  | { t: "html"; html: string }
  | { t: "rule" };

/** A centred hairline with a small gold diamond: the house ornament. */
const ornament = (w = 64, pad = "0 auto 26px") =>
  `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:${pad}"><tr>
<td width="${w}" style="border-top:1px solid ${C.gold};font-size:0;line-height:0;opacity:.7">&nbsp;</td>
<td style="padding:0 10px;font:10px/1 ${SANS};color:${C.gold}">&#9670;</td>
<td width="${w}" style="border-top:1px solid ${C.gold};font-size:0;line-height:0;opacity:.7">&nbsp;</td></tr></table>`;

function button(label: string, href: string) {
  const h = esc(href), l = esc(label);
  // Outlook gets a VML button; everyone else a gilded table cell.
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:10px auto 28px"><tr><td align="center">
<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${h}" style="height:52px;v-text-anchor:middle;width:280px;" arcsize="4%" strokecolor="${C.goldHi}" fillcolor="${C.gold}"><w:anchorlock/><center style="color:#1a1018;font-family:Georgia,serif;font-size:14px;letter-spacing:3px;">${l.toUpperCase()}</center></v:roundrect><![endif]-->
<!--[if !mso]><!-- --><a href="${h}" style="display:inline-block;padding:18px 40px;background:${C.gold};background-image:linear-gradient(180deg,${C.goldHi} 0%,${C.gold} 48%,${C.goldLo} 100%);border:1px solid ${C.goldHi};border-radius:2px;font:600 13px/1 ${DISPLAY};letter-spacing:.22em;text-transform:uppercase;color:#1a1018;text-decoration:none;mso-hide:all">${l}</a><!--<![endif]-->
</td></tr></table>`;
}

function block(b: Block): string {
  switch (b.t) {
    case "p":
      return `<p style="margin:0 0 18px;font:17px/1.75 ${SERIF};color:${C.body}">${esc(b.text).replace(/\n/g, "<br>")}</p>`;
    case "h":
      return `<p style="margin:34px 0 14px;font:600 11px/1.3 ${SANS};letter-spacing:.26em;text-transform:uppercase;color:${C.gold}">${esc(b.text)}</p>`;
    case "facts":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 26px;border-top:1px solid ${C.line}">${b.rows
        .map(([k, v]) => `<tr><td style="padding:14px 14px 14px 0;border-bottom:1px solid ${C.line};font:600 10.5px/1.5 ${SANS};letter-spacing:.2em;text-transform:uppercase;color:${C.dim};width:36%;vertical-align:top">${esc(k)}</td><td style="padding:12px 0;border-bottom:1px solid ${C.line};font:17px/1.5 ${SERIF};color:${C.ivory};vertical-align:top">${esc(v)}</td></tr>`)
        .join("")}</table>`;
    case "button":
      return button(b.label, b.href);
    case "code": {
      // each character engraved in its own gold-edged cell
      const cells = [...b.code].map((ch) => `<td style="padding:0 3px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="42" height="58" style="width:42px;height:58px;border:1px solid ${C.gold};border-radius:3px;background:${C.well};background-image:linear-gradient(180deg,#22172a,${C.well});font:500 28px/58px ${DISPLAY};color:${C.goldHi};text-align:center">${esc(ch)}</td></tr></table></td>`).join("");
      return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:6px auto 14px"><tr>${cells}</tr></table>
<p style="margin:0 0 30px;text-align:center;font:600 10.5px/1.6 ${SANS};letter-spacing:.24em;text-transform:uppercase;color:${C.dim}">${esc(b.note ?? "")}</p>`;
    }
    case "qr":
      return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:8px auto 12px"><tr><td style="padding:1px;background:${C.gold};border-radius:6px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${C.ivory};padding:16px;border-radius:5px"><img src="${SITE}/api/ticket/${esc(b.code)}/qr" width="190" height="190" alt="Your entry QR code" style="display:block;width:190px;height:190px"></td></tr></table></td></tr></table>${b.caption ? `<p style="margin:0 0 26px;text-align:center;font:600 10.5px/1.6 ${SANS};letter-spacing:.2em;text-transform:uppercase;color:${C.dim}">${esc(b.caption)}</p>` : ""}`;
    case "quote":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 24px"><tr><td width="2" style="background:${C.gold};font-size:0">&nbsp;</td><td style="padding:4px 0 4px 20px;font:19px/1.6 ${SERIF};color:${C.ivory}">${esc(b.text)}</td></tr></table>`;
    case "list":
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px">${b.items.map((i) => `<tr><td style="padding:7px 14px 7px 0;color:${C.gold};font:9px/2.6 ${SANS};vertical-align:top">&#9670;</td><td style="padding:4px 0;font:17px/1.65 ${SERIF};color:${C.body}">${esc(i)}</td></tr>`).join("")}</table>`;
    case "notice":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 22px"><tr><td style="padding:16px 18px;background:${C.well};border:1px solid ${C.line};border-radius:4px;font:13.5px/1.65 ${SANS};color:${C.dim}">${esc(b.text)}</td></tr></table>`;
    case "html":
      return `<div style="font:17px/1.75 ${SERIF};color:${C.body}">${b.html}</div>`;
    case "rule":
      return ornament(48, "10px auto 30px");
  }
}

const fmtToday = () => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());

export function renderEmail(opts: {
  preheader: string; eyebrow: string; title: string; blocks: Block[]; unsubscribeUrl?: string; signoff?: boolean;
  /** Centre the whole body (codes, confirmations). Default: centred header, left-set body. */
  centered?: boolean;
  /** One line of fine print under the footer explaining why this email was sent. */
  reason?: string;
}): { html: string; text: string } {
  const body = opts.blocks.map(block).join("\n");
  const align = opts.centered ? "center" : "left";
  const s = brand.social;
  const html = `<!doctype html><html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(opts.title)}</title>
<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;500;600&family=EB+Garamond:wght@400;500&display=swap" rel="stylesheet"><!--<![endif]-->
<style>@media (max-width:520px){.pad{padding:4px 22px 34px!important}h1{font-size:26px!important}}</style>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
</head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${esc(opts.preheader)}${"&#8199;&#65279;&#847;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page}"><tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">

<tr><td style="padding:0 4px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font:600 10px/1 ${SANS};letter-spacing:.3em;text-transform:uppercase;color:${C.dim}">The Believing Room</td>
<td align="right" style="font:600 10px/1 ${SANS};letter-spacing:.22em;text-transform:uppercase;color:${C.faint}">${esc(fmtToday())}</td>
</tr></table></td></tr>

<tr><td style="padding:1px;background:${C.edge};background-image:linear-gradient(180deg,#6b5530,${C.edge} 30%,#241a1e);border-radius:14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:13px">
<tr><td style="border-radius:13px 13px 0 0;overflow:hidden;font-size:0;line-height:0"><a href="${SITE}" style="text-decoration:none"><img src="${SITE}/email/masthead-1200.jpg" width="598" alt="The Believing Room. Where talent meets opportunity." style="display:block;width:100%;max-width:598px;height:auto;border:0;border-radius:13px 13px 0 0"></a></td></tr>
<tr><td style="padding:6px 44px 44px" class="pad">
<p style="margin:0 0 14px;text-align:center;font:600 10.5px/1 ${SANS};letter-spacing:.34em;text-transform:uppercase;color:${C.gold}">&#9670;&nbsp;&nbsp;${esc(opts.eyebrow)}&nbsp;&nbsp;&#9670;</p>
<h1 style="margin:0 0 20px;text-align:center;font:500 31px/1.22 ${DISPLAY};letter-spacing:.02em;color:${C.ivory}">${esc(opts.title)}</h1>
${ornament()}
<div style="text-align:${align}">
${body}
</div>
${opts.signoff === false ? "" : `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:30px 0 0"><tr>
<td width="56" style="padding-right:16px;vertical-align:middle"><img src="${SITE}/email/seal-160.png" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border:0"></td>
<td style="vertical-align:middle"><p style="margin:0 0 3px;font:16px/1.4 ${SERIF};color:${C.dim}">With belief,</p><p style="margin:0;font:500 15px/1.4 ${DISPLAY};letter-spacing:.06em;color:${C.ivory}">The Believing Room Team</p></td>
</tr></table>`}
</td></tr></table>
</td></tr>

<tr><td align="center" style="padding:34px 20px 0">
${ornament(40, "0 auto 18px")}
<p style="margin:0 0 14px;font:500 12px/1.6 ${DISPLAY};letter-spacing:.28em;text-transform:uppercase;color:${C.gold}">${esc(brand.tagline.replace(/\.$/, ""))}</p>
<p style="margin:0 0 16px;font:12px/1.9 ${SANS};color:${C.faint}">
<a href="${s.youtube}" style="color:${C.dim};text-decoration:none">YouTube</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${s.instagram}" style="color:${C.dim};text-decoration:none">Instagram</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${s.linkedin}" style="color:${C.dim};text-decoration:none">LinkedIn</a>&nbsp;&nbsp;&middot;&nbsp;&nbsp;<a href="${SITE}" style="color:${C.dim};text-decoration:none">Website</a>
</p>
<p style="margin:0;font:11.5px/1.8 ${SANS};color:${C.faint}">The Believing Room &middot; <a href="mailto:${brand.contactEmail}" style="color:${C.faint};text-decoration:underline">${brand.contactEmail}</a>${opts.reason ? `<br>${esc(opts.reason)}` : ""}${opts.unsubscribeUrl ? `<br><a href="${esc(opts.unsubscribeUrl)}" style="color:${C.faint};text-decoration:underline">Unsubscribe from updates</a>` : ""}</p>
</td></tr>

</table></td></tr></table></body></html>`;

  const text = [
    opts.title,
    "",
    ...opts.blocks.flatMap((b) => {
      switch (b.t) {
        case "p": case "quote": case "notice": return [b.text, ""];
        case "h": return [b.text.toUpperCase()];
        case "facts": return [...b.rows.map(([k, v]) => `${k}: ${v}`), ""];
        case "button": return [`${b.label}: ${b.href}`, ""];
        case "code": return [b.code, b.note ?? "", ""];
        case "qr": return [`Ticket code: ${b.code}`, ""];
        case "list": return [...b.items.map((i) => `- ${i}`), ""];
        case "html": return [b.html.replace(/<[^>]+>/g, ""), ""];
        case "rule": return ["---"];
      }
    }),
    opts.signoff === false ? "" : "With belief,\nThe Believing Room Team",
    "",
    SITE,
    opts.reason ?? "",
    opts.unsubscribeUrl ? `Unsubscribe: ${opts.unsubscribeUrl}` : "",
  ].join("\n");
  return { html, text };
}

export const siteUrl = SITE;
