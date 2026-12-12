import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { acknowledgement, applicationDecision, broadcast, registrationApproved } from "@/lib/email/templates";
import { renderMarkdown } from "@/lib/markdown";
import { parseCsv } from "@/lib/csv";

describe("email templates", () => {
  it("renders an acknowledgement with the reference, escaped and with a text part", () => {
    const m = acknowledgement("candidate", "Aanya <b>Sharma</b>", "TBR-C-ABC123");
    expect(m.subject).toContain("TBR-C-ABC123");
    expect(m.html).toContain("TBR-C-ABC123");
    expect(m.html).not.toContain("<b>Sharma</b>");
    expect(m.text).toContain("With belief,\nThe Believing Room Team");
  });
  it("puts the ticket QR in the approval email", () => {
    const m = registrationApproved("Ravi Kumar", { title: "Summit", slug: "summit", starts_at: "2027-03-04T03:30:00Z", venue: "Hall", city: "New Delhi" }, "a1b2c3d4e5f6a1b2c3d4e5f6", "TBR-D-1");
    expect(m.html).toContain("/api/ticket/a1b2c3d4e5f6a1b2c3d4e5f6/qr");
    expect(m.html).toMatch(/IST/);
  });
  it("adds an unsubscribe link to broadcasts", () => {
    const m = broadcast("Hello", "Hello", "Para one\n\nPara two", "Go", "https://x.test", "https://site/unsubscribe?e=a&s=b");
    expect(m.html).toContain("Unsubscribe");
    expect(m.html.match(/<p style/g)!.length).toBeGreaterThanOrEqual(2);
  });
  it("words a rejection kindly", () => {
    expect(applicationDecision("Meera", "not_selected").html).toContain("apply again");
  });
});

describe("markdown", () => {
  it("escapes raw HTML and unsafe links", () => {
    const h = renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1)) [ok](https://example.com)');
    expect(h).not.toContain("<script>");
    expect(h).not.toContain("javascript:");
    expect(h).toContain('rel="noopener noreferrer"');
  });
});

describe("csv import", () => {
  it("parses quoted fields, escaped quotes and CRLF", () => {
    const rows = parseCsv('name,notes\r\n"Acme, Inc.","He said ""hi"""\r\nBeta,\r\n');
    expect(rows).toEqual([{ name: "Acme, Inc.", notes: 'He said "hi"' }, { name: "Beta", notes: "" }]);
  });
});

describe("image pipeline settings", () => {
  it("AVIF q62 / WebP q84 at 1600px stays far smaller than a high-quality JPEG", async () => {
    // A noisy photographic-ish test card.
    const w = 3000, h = 2000;
    const raw = Buffer.alloc(w * h * 3);
    for (let i = 0; i < raw.length; i += 3) { const x = (i / 3) % w, y = Math.floor(i / 3 / w); raw[i] = (x * 0.08 + Math.sin(y / 40) * 60 + 90) & 255; raw[i + 1] = (y * 0.1 + 40) & 255; raw[i + 2] = ((x ^ y) % 97) + 80; }
    const jpeg = await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
    const base = sharp(jpeg).rotate().resize({ width: 1600, withoutEnlargement: true });
    const [avif, webp] = await Promise.all([base.clone().avif({ quality: 62, effort: 4 }).toBuffer(), base.clone().webp({ quality: 84, effort: 5 }).toBuffer()]);
    expect(avif.length).toBeLessThan(jpeg.length / 3);
    expect(webp.length).toBeLessThan(jpeg.length / 2);
    const meta = await sharp(avif).metadata();
    expect(meta.width).toBe(1600);
  }, 60000);
});
