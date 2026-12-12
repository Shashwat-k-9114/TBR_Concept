import QRCode from "qrcode";
import { siteUrl } from "@/lib/email/layout";

export const runtime = "nodejs";

/** PNG QR for a ticket. The code is a 96-bit random token, so the image reveals nothing and can be cached forever. */
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const code = (await ctx.params).code.replace(/[^a-f0-9]/gi, "").slice(0, 48);
  if (code.length < 16) return new Response("Not found", { status: 404 });
  const png = await QRCode.toBuffer(`${siteUrl}/ticket/${code}`, { type: "png", width: 420, margin: 1, errorCorrectionLevel: "M", color: { dark: "#160f1cff", light: "#f6f1e9ff" } });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" } });
}
