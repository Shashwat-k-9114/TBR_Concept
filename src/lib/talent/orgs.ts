/**
 * One college, however it is typed. Applicants write "BIT Mesra Noida", "Birla Institute of Technology Mesra Noida Off-Campus"
 * or "bit noida"; all of them should land on the same organisation so the college portal and the divisions are right.
 */
const ALIASES: [RegExp, string][] = [
  [/birla|bit\s*mesra|bit\s*noida|\bbit\b.*noida/i, "Birla Institute of Technology, Mesra (Noida Campus)"],
  [/indira|indra\s*gandhi\s*national\s*open|\bignou\b/i, "Indira Gandhi National Open University"],
  [/asian\s*business\s*school/i, "Asian Business School"],
];

/** The display name to store for a college, after resolving known aliases. */
export function canonicalCollege(raw: string): string {
  const name = raw.trim().replace(/\s+/g, " ");
  for (const [re, canon] of ALIASES) if (re.test(name)) return canon;
  return name;
}

/** Comparison key: lower case, letters and digits only. */
export const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");
