import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
/** Supabase project origin (storage images, auth, realtime). Empty until configured. */
/** Only the production deployment is indexed; previews (VERCEL_ENV=preview) send noindex on every response, the static 3D home included. */
const INDEXABLE = !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";
const SUPABASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");

const csp = [
  "default-src 'self'",
  // Next injects inline bootstrap scripts; the hero boot script is inline too.
  // 'wasm-unsafe-eval' lets the 3D home's meshopt decoder (WebAssembly) run; it does not allow JavaScript eval.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${isProd ? "" : "'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://i.ytimg.com ${SUPABASE}`,
  "font-src 'self' data:",
  "frame-src https://www.youtube-nocookie.com https://www.instagram.com",
  `connect-src 'self' ${SUPABASE} ${SUPABASE.replace("https://", "wss://")}${isProd ? "" : " ws: wss:"}`,
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The cinematic 3D home (built from /cinematic into public/home.html) is the front door.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/home.html" }], afterFiles: [], fallback: [] };
  },
  async redirects() {
    return [
      { source: "/register/student", destination: "/register/candidate", permanent: true },
      { source: "/for-companies", destination: "/for-recruiters", permanent: true },
      { source: "/industries/finance", destination: "/industries/finance-accounting", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          ...(INDEXABLE ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
        ],
      },
      // The check-in scanner needs the camera. Later entries override the same header key above.
      { source: "/admin/checkin", headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" }] },
      { source: "/", headers: [{ key: "Cache-Control", value: "public, max-age=0, must-revalidate" }] },
      { source: "/assets/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/:dir(type|logo|tex|partners)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }] },
      { source: "/:dir(venue|env)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }] },
    ];
  },
};

export default nextConfig;
