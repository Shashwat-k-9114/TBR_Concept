import type { Metadata } from "next";
import { DraftNotice, PageShell, Prose } from "@/components/layout/PageShell";
import { AnalyticsOptOut } from "@/components/legal/AnalyticsOptOut";

export const metadata: Metadata = { title: "Privacy notice", description: "What personal data we collect, why, who can see it and how to have it removed.", alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <PageShell eyebrow="Legal" title={<>Privacy <em>notice.</em></>} lede="What we collect, why, who sees it, and how you can have it corrected or deleted.">
      <DraftNotice>{"This notice describes how the site handles your data today. It is being finalised, including the data controller’s registered details, before the first event."}</DraftNotice>
      <Prose>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Student applications:</strong> name, email, phone, college, course, graduation year, industry, skills, résumé link, optional links, pitch summary and optional experience.</li>
          <li><strong>Audience orders:</strong> name, email, phone, attendee names, quantity and payment status. Card and bank details are handled by the payment provider and never reach our servers.</li>
          <li><strong>Enquiries and contact messages</strong> from companies, colleges and visitors, and email addresses on waitlists.</li>
          <li><strong>Consent records:</strong> each consent you give or decline, with the time it was recorded.</li>
        </ul>
        <h2>Why</h2>
        <p>To run screening and the event, issue tickets, reply to you, and (only if you agreed separately) publish recorded content. We do not sell personal data.</p>
        <h2>Who can see it</h2>
        <p>Authorised organisers only. Applications and résumés are never shown publicly or through public interfaces. Participating companies receive candidate details only for candidates who agree to be introduced.</p>
        <h2>Service providers</h2>
        <p>A hosting provider (Vercel), a database provider (Neon), an email provider (Resend) and a payment provider, once each is configured. They process data on our behalf.</p>
        <h2>Retention and deletion</h2>
        <p>Unsuccessful applications and their résumés are intended to be deleted after the retention period set per edition (to be confirmed). You may ask us at any time to delete your application and résumé.</p>
        <h2>Your rights</h2>
        <p>To access, correct or erase your data, or to withdraw a consent, write to us via the <a href="/contact">contact page</a>.</p>
        <h2>Cookies and storage</h2>
        <p>We set no tracking or advertising cookies. Your browser stores a small flag so the intro animation plays once, and, if you choose, a draft of your application on your own device. Video embeds use YouTube’s privacy-enhanced mode and load only when you press play.</p>
        <h2 id="analytics">Website analytics</h2>
        <p>To learn which pages help people and where visitors come from, the site counts visits with its own analytics. It is built to work without personal data:</p>
        <ul>
          <li><strong>No cookies, no fingerprinting, no third parties.</strong> Nothing is shared with advertising or analytics companies.</li>
          <li><strong>Your IP address is never stored.</strong> To tell one visit from the next, the server combines your IP address and browser type with a secret key that changes every day, keeps only the scrambled result, and deletes the key when the day ends. After that, the result cannot be traced back to you or linked to another day.</li>
          <li><strong>What is recorded:</strong> the page, the time, how long the page was open, the site that sent you (just its name), campaign tags in the link, your approximate location at city level as provided by our hosting provider (the city name and its rough coordinates, rounded to about 10 km), device type, browser and operating system, and clicks on links and buttons. When you send a form we record that a form was sent, never what you typed.</li>
          <li><strong>Not counted:</strong> visits from browsers that send Do Not Track or Global Privacy Control, people signed in to the site, and automated bots.</li>
          <li><strong>Kept for about 13 months,</strong> then deleted. The figures are seen only by organisers, as totals.</li>
        </ul>
        <AnalyticsOptOut />
        <h2>Our social media accounts</h2>
        <p>We connect our own Instagram, YouTube and LinkedIn accounts to see how our posts perform. We receive only the totals those platforms provide to account owners (such as views, likes and follower counts). We do not collect lists of followers or the profiles of people who interact with our posts.</p>
      </Prose>
    </PageShell>
  );
}
