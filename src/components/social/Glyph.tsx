/** Simple platform marks for labelling (not the official logos). */
export function Glyph({ p, size = 16 }: { p: string; size?: number }) {
  const s = { width: size, height: size, "aria-hidden": true } as const;
  switch (p) {
    case "instagram":
      return <svg viewBox="0 0 24 24" {...s}><defs><linearGradient id="g-ig" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#feda75" /><stop offset=".35" stopColor="#fa7e1e" /><stop offset=".6" stopColor="#d62976" /><stop offset="1" stopColor="#4f5bd5" /></linearGradient></defs><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="url(#g-ig)" strokeWidth="2.2" /><circle cx="12" cy="12" r="4.2" fill="none" stroke="url(#g-ig)" strokeWidth="2.2" /><circle cx="17.4" cy="6.6" r="1.3" fill="url(#g-ig)" /></svg>;
    case "linkedin":
      return <svg viewBox="0 0 24 24" {...s}><rect x="2" y="2" width="20" height="20" rx="4" fill="#0a66c2" /><path d="M7 10h2.6v7.5H7zM8.3 6.2a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11.2 10h2.5v1.1c.4-.7 1.3-1.3 2.6-1.3 2.4 0 2.9 1.5 2.9 3.6v4.1h-2.6v-3.6c0-.9 0-2-1.2-2s-1.5.9-1.5 1.9v3.7h-2.7z" fill="#fff" /></svg>;
    case "youtube":
      return <svg viewBox="0 0 24 24" {...s}><rect x="1.5" y="5" width="21" height="14" rx="4.2" fill="#ff0033" /><path d="M10 9l5.2 3L10 15z" fill="#fff" /></svg>;
    case "x":
      return <svg viewBox="0 0 24 24" {...s}><rect x="2" y="2" width="20" height="20" rx="5" fill="#000" stroke="#333" /><path d="M7 6.5h2.9l7.1 11H14.1zM16.6 6.5L7.4 17.5" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>;
    case "facebook":
      return <svg viewBox="0 0 24 24" {...s}><circle cx="12" cy="12" r="10" fill="#0866ff" /><path d="M13.2 20v-6h2l.3-2.4h-2.3v-1.5c0-.7.2-1.2 1.2-1.2h1.2V6.8c-.2 0-1-.1-1.8-.1-1.8 0-3 1.1-3 3.1v1.8H8.8V14h2v6z" fill="#fff" /></svg>;
    default:
      return <svg viewBox="0 0 24 24" {...s}><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /></svg>;
  }
}
export const PLATFORM_NAME: Record<string, string> = { instagram: "Instagram", linkedin: "LinkedIn", youtube: "YouTube", x: "X", facebook: "Facebook" };
