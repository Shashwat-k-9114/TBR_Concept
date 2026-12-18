/** Lets the team add the console to a phone's home screen as its own app ("TBR Ops"). */
export const dynamic = "force-static";

export function GET() {
  return Response.json({
    name: "TBR Ops",
    short_name: "TBR Ops",
    description: "The Believing Room's ops center: leads, events, marketing, finance and the website.",
    start_url: "/admin",
    scope: "/admin",
    display: "standalone",
    background_color: "#120c17",
    theme_color: "#120c17",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Today", url: "/admin" },
      { name: "New lead", url: "/admin/leads/new" },
      { name: "Check-in scanner", url: "/admin/checkin" },
      { name: "Social calendar", url: "/admin/social" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } });
}
