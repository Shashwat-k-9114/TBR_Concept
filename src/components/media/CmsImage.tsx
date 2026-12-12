import type { Media } from "@/lib/media";
import { srcset } from "@/lib/media";

/**
 * Responsive, modern-format image from the CMS: AVIF first, WebP fallback, exact intrinsic size (no layout shift),
 * a blurred placeholder while it loads, and lazy loading unless it is above the fold.
 */
export function CmsImage({ m, sizes, priority, className, style }: { m: Media; sizes: string; priority?: boolean; className?: string; style?: React.CSSProperties }) {
  const v = m.variants;
  if (!v.length) return null;
  return (
    <picture>
      <source type="image/avif" srcSet={srcset(m, "avif")} sizes={sizes} />
      <img
        src={v[Math.min(1, v.length - 1)].webp} srcSet={srcset(m, "webp")} sizes={sizes} width={m.width} height={m.height} alt={m.alt}
        loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "auto"} className={className}
        style={{ backgroundImage: m.placeholder ? `url(${m.placeholder})` : undefined, backgroundSize: "cover", height: "auto", ...style }}
      />
    </picture>
  );
}
