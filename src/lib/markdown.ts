import { Marked } from "marked";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Markdown from the CMS. Raw HTML is escaped, links are limited to http(s)/mailto/relative, external links open safely. */
const md = new Marked({
  gfm: true,
  renderer: {
    html: ({ text }) => esc(text),
    link({ href, title, tokens }) {
      const ok = /^(https?:|mailto:|\/|#)/i.test(href);
      const inner = this.parser.parseInline(tokens);
      if (!ok) return inner;
      const ext = /^https?:/i.test(href) && !href.includes("thebelievingroom.com");
      return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ""}${ext ? ' rel="noopener noreferrer" target="_blank"' : ""}>${inner}</a>`;
    },
    image({ href, text }) {
      return /^https:/i.test(href) ? `<img src="${esc(href)}" alt="${esc(text)}" loading="lazy" decoding="async">` : "";
    },
  },
});

export const renderMarkdown = (s: string) => md.parse(s ?? "", { async: false }) as string;
export const plain = (s: string) => (s ?? "").replace(/[#*_>`~\[\]()!-]/g, "").replace(/\s+/g, " ").trim();
