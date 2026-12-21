export type Variant = { w: number; avif: string; webp: string };
export type Media = { id: string; alt: string; width: number; height: number; variants: Variant[]; placeholder: string | null; credit?: string | null };

export const srcset = (m: Media, fmt: "avif" | "webp") => m.variants.map((v) => `${v[fmt]} ${v.w}w`).join(", ");
export const largest = (m: Media) => m.variants[m.variants.length - 1]?.webp ?? "";
export const nearest = (m: Media, w: number) => (m.variants.find((v) => v.w >= w) ?? m.variants[m.variants.length - 1])?.webp ?? "";

/** A photo credit fit to print: internal import tags (like "s01-show:DSC01509") are not credits. */
export const publicCredit = (credit: string | null | undefined) => (credit && !/^[a-z0-9-]+:[^\s]+$/i.test(credit) ? credit : null);
