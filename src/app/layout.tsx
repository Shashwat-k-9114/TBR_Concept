import type { Metadata, Viewport } from "next";
import { Cinzel, EB_Garamond } from "next/font/google";
import Script from "next/script";
import { brand, socialLinks } from "@/config/site";
import { isIndexable } from "@/lib/indexing";
import { CURTAIN_GUARD, CurtainIntro } from "@/components/layout/CurtainIntro";
import { Footer } from "@/components/layout/Footer";
import { GlassNavigation } from "@/components/layout/GlassNavigation";
import { SiteChrome } from "@/components/layout/SiteChrome";
import "./globals.css";

// Body and UI: DM Sans. Headlines: Space Grotesk, bold and slightly condensed in spacing, for the stage-show voice (both SIL OFL).
// Cinematic type: EB Garamond for reading, Cinzel (Roman capitals, like film title cards) for headings and labels. No italics anywhere.
const body = EB_Garamond({ subsets: ["latin"], style: ["normal"], variable: "--font-grotesk", display: "swap" });
const head = Cinzel({ subsets: ["latin"], variable: "--font-head", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(brand.url),
  title: { default: `${brand.name}: ${brand.tagline}`, template: `%s · ${brand.name}` },
  description: brand.description,
  openGraph: {
    type: "website",
    siteName: brand.name,
    locale: "en_IN",
    title: brand.name,
    description: brand.description,
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/", types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: "The Believing Room Journal" }] } },
  robots: isIndexable() ? undefined : { index: false, follow: false },
};

/** Factual organisation data only: no events, dates, ratings or audience figures. */
const orgJsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${brand.url}/#org`,
    name: brand.name,
    url: brand.url,
    logo: `${brand.url}/brand/icon-512.png`,
    description: brand.description,
    email: brand.contactEmail,
    alternateName: ["TBR", "Believing Room"],
    slogan: "Where Opportunity Meets Belief.",
    foundingLocation: { "@type": "Place", name: "Noida, Uttar Pradesh, India" },
    areaServed: [
      ...["New Delhi", "Noida", "Greater Noida", "Gurugram", "Faridabad", "Ghaziabad"].map((name) => ({ "@type": "City", name })),
      { "@type": "Country", name: "India" },
    ],
    knowsAbout: ["Internships in India", "Internships in Delhi NCR", "Early-career hiring", "Campus recruitment", "Off-campus placement", "Job fairs and hiring events", "Hiring interns and freshers", "College placements", "Live pitching", "Fresher jobs", "Internship scams"],
    sameAs: socialLinks.map((s) => s.href),
  },
  { "@context": "https://schema.org", "@type": "WebSite", "@id": `${brand.url}/#site`, name: brand.name, url: brand.url, inLanguage: "en-IN", publisher: { "@id": `${brand.url}/#org` } },
];

export const viewport: Viewport = {
  themeColor: "#160f1c",
  colorScheme: "dark light",
};

/** Runs before first paint: marks JS availability (reveals) and weak devices (cheaper glass). */
const bootScript = `(function(){try{var d=document.documentElement;d.classList.add('js');
if((navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=2)d.classList.add('low-gfx');
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${body.variable} ${head.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <script dangerouslySetInnerHTML={{ __html: CURTAIN_GUARD }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c") }} />
      </head>
      <body suppressHydrationWarning>
        <SiteChrome
          before={
            <>
              <CurtainIntro />
              <a href="#main" className="skip-link">Skip to content</a>
              <GlassNavigation />
            </>
          }
          after={<Footer />}
        >
          {children}
        </SiteChrome>
        <Script src="/a.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
