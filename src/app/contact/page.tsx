import type { Metadata } from "next";
import { brand } from "@/config/site";
import { ContactForm } from "@/components/forms/EnquiryForms";
import { PageShell } from "@/components/layout/PageShell";

import { copy, rich, type T } from "@/lib/site/copy";
export const metadata: Metadata = {
  title: "Contact",
  description: "Contact The Believing Room. Students, parents, companies, colleges and media: ask us anything about the show, taking part, hiring or partnering.",
  alternates: { canonical: "/contact" },
};

export default async function Contact() {
  const t = await copy("contact");
  const site = await copy("site");
  const email = site("contact-email", brand.contactEmail);
  return (
    <PageShell eyebrow={t("contact", "Contact")} title={<>{rich(t("say-hello", "Say *hello.*"))}</>} lede={t("students-parents-companies-colleges-press", "Students, parents, companies, colleges, press: every message is read by a person.")}>
      <div className="grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="glass glass-frost p-7 sm:p-10 [--r:1.8rem]"><ContactForm /></div>
        <div className="prose-arena">
          <h2>{t("direct", "Direct")}</h2>
          {email ? <p><a href={`mailto:${email}`}>{email}</a></p> : <p>{t("a-public-email-address-and", "A public email address and phone number will be listed here once they are set up. Until then, use the form.")}</p>}
          <p>{t("every-channel-in-one-place", "Every channel in one place:")}{" "}<a href="/links">{t("all-our-links", "all our links")}</a>.</p>
          <h2>{t("for-parents", "For parents")}</h2>
          <p>{t("read-the", "Read the")}{" "}<a href="/faq">{t("faq", "FAQ")}</a>{t("the", ", the")}{" "}<a href="/terms">{t("terms", "terms")}</a>{" "}{t("and-the", "and the")}{" "}<a href="/refund-policy">{t("refund-policy", "refund policy")}</a>{t("nothing-is-charged-to-apply", ". Nothing is charged to apply, and a ticket never promises an internship.")}</p>
        </div>
      </div>
    </PageShell>
  );
}
