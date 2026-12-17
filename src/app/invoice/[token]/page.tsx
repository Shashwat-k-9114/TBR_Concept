import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dbConfigured, one } from "@/lib/db/sql";
import { InvoiceSheet, type Company, type InvoiceData } from "@/components/finance/InvoiceSheet";
import { PrintButton } from "@/components/finance/PrintButton";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

/** The link sent to a client. The 128-bit token is the only key; draft invoices are not shown. */
export default async function PublicInvoice({ params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.replace(/[^a-f0-9]/g, "");
  if (!dbConfigured() || token.length !== 32) notFound();
  const inv = await one<InvoiceData>("select number, status, issued_on, due_on, items, tax_mode, gst_rate, bill_to, notes, paid_inr from invoices where public_token = $1 and status <> 'draft'", [token]);
  if (!inv) notFound();
  const co = (await one<{ value: Company }>("select value from site_settings where key = 'finance'"))?.value ?? {};
  return (
    <section style={{ background: "#160f1c", minHeight: "100svh", padding: "96px 14px 48px" }}>
      <div className="no-print" style={{ maxWidth: 820, margin: "0 auto 14px", textAlign: "right" }}><PrintButton /></div>
      <InvoiceSheet inv={inv} co={co} />
    </section>
  );
}
