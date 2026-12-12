/** Clock helpers kept out of components so render stays pure (react-hooks/purity). */
export const nowMs = () => Date.now();
export const isLive = (iso: string | null | undefined) => Boolean(iso) && Date.parse(iso!) <= Date.now();
export const daysUntil = (isoDate: string) => Math.ceil((Date.parse(isoDate) - Date.now()) / 86400000);
export const withinDays = (iso: string, days: number) => Date.now() - Date.parse(iso) < days * 86400000;
