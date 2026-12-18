/** Clock helpers kept out of components so render stays pure (react-hooks/purity). */
export const nowMs = () => Date.now();
export const isLive = (iso: string | null | undefined) => Boolean(iso) && Date.parse(iso!) <= Date.now();
export const daysUntil = (isoDate: string) => Math.ceil((Date.parse(isoDate) - Date.now()) / 86400000);
export const withinDays = (iso: string, days: number) => Date.now() - Date.parse(iso) < days * 86400000;
/** Today's date in India (YYYY-MM-DD), and the same for N days ahead. */
export const istDate = (plusDays = 0) => new Date(Date.now() + 5.5 * 3600000 + plusDays * 86400000).toISOString().slice(0, 10);
export const istHour = () => new Date(Date.now() + 5.5 * 3600000).getUTCHours();
