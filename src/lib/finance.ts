/** Shared finance vocabulary and Indian financial-year helpers (FY runs 1 April – 31 March). */
export const INCOME_CATEGORIES = ["Sponsorship", "Recruiter fees", "Campus partnership", "Workshops & grooming", "Delegate passes", "Grants", "Other income"];
export const EXPENSE_CATEGORIES = ["Venue", "Production & shoot", "Editing & post", "Food & hospitality", "Travel", "Printing & stationery", "Marketing & ads", "Software & tools", "Legal & compliance", "Salaries & stipends", "Prizes & certificates", "Bank charges", "Other expense"];
export const TXN_KINDS = ["income", "expense", "capital", "drawing"] as const;
export const METHODS = ["bank", "upi", "cash", "card", "cheque", "other"] as const;

export function fyOf(d = new Date()): { label: string; start: string; end: string } {
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return { label: `${y}-${String((y + 1) % 100).padStart(2, "0")}`, start: `${y}-04-01`, end: `${y + 1}-03-31` };
}

export type Item = { description: string; qty: number; rate: number };
export const itemsTotal = (items: Item[]) => items.reduce((a, i) => a + Number(i.qty || 0) * Number(i.rate || 0), 0);
export function taxes(subtotal: number, mode: string, rate = 0.18) {
  if (mode === "cgst_sgst") return { cgst: +(subtotal * rate / 2).toFixed(2), sgst: +(subtotal * rate / 2).toFixed(2), igst: 0 };
  if (mode === "igst") return { cgst: 0, sgst: 0, igst: +(subtotal * rate).toFixed(2) };
  return { cgst: 0, sgst: 0, igst: 0 };
}

/** Rupees in words, Indian numbering (for invoices). */
export function rupeesInWords(n: number): string {
  const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x: number) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? " " + a[x % 10] : ""}`);
  const three = (x: number) => (x >= 100 ? `${a[Math.floor(x / 100)]} Hundred${x % 100 ? " " + two(x % 100) : ""}` : two(x));
  const r = Math.floor(n), p = Math.round((n - r) * 100);
  if (r === 0 && p === 0) return "Zero Rupees";
  const parts: string[] = [];
  const crore = Math.floor(r / 1e7), lakh = Math.floor((r % 1e7) / 1e5), thousand = Math.floor((r % 1e5) / 1e3), rest = r % 1e3;
  if (crore) parts.push(`${three(crore)} Crore`);
  if (lakh) parts.push(`${two(lakh)} Lakh`);
  if (thousand) parts.push(`${two(thousand)} Thousand`);
  if (rest) parts.push(three(rest));
  return `${parts.join(" ")} Rupees${p ? ` and ${two(p)} Paise` : ""} Only`;
}
