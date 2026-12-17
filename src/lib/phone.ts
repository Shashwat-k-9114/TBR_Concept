/** Normalises an Indian or international number to WhatsApp's digits-only E.164 form (no "+"). Null if unusable. */
export function waPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^0?[6-9]\d{9}$/.test(d)) d = "91" + d.replace(/^0/, "");
  return /^\d{10,15}$/.test(d) ? d : null;
}
export const waLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
