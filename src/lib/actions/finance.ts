"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertFounder } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { insert, jsonb, one, q, update } from "@/lib/db/sql";
import { fyOf, itemsTotal, taxes, type Item } from "@/lib/finance";
import { renderEmail, siteUrl } from "@/lib/email/layout";
import { sendMail } from "@/lib/email/send";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const money = (f: FormData, k: string) => Math.max(0, Number((str(f, k) ?? "0").replace(/[,₹\s]/g, "")) || 0);
const inr = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);
const paths = () => ["/admin/finance", "/admin/finance/transactions", "/admin/finance/invoices"].forEach((p) => revalidatePath(p));

// ---------------------------------------------------------------- transactions
export async function saveTxn(id: string | null, f: FormData) {
  const me = await assertFounder();
  const kind = str(f, "kind") ?? "expense";
  const row = {
    kind, occurred_on: str(f, "occurred_on") ?? new Date().toISOString().slice(0, 10), category: str(f, "category") ?? (kind === "income" ? "Other income" : kind === "expense" ? "Other expense" : "Capital"),
    description: str(f, "description") ?? "Untitled", amount_inr: money(f, "amount_inr"), gst_inr: money(f, "gst_inr"), method: str(f, "method") ?? "bank",
    reference: str(f, "reference"), counterparty: str(f, "counterparty"), org_id: str(f, "org_id"), event_id: str(f, "event_id"), lead_id: str(f, "lead_id"),
    partner: str(f, "partner"), receipt_url: str(f, "receipt_url"),
  };
  if (!row.amount_inr) throw new Error("Enter an amount.");
  if (id) await update("transactions", id, row);
  else {
    const t = await insert<{ id: string }>("transactions", { ...row, created_by: me.id }, "id");
    await audit(me.id, `txn.${kind}`, "transaction", t.id, `${kind === "income" ? "Income" : kind === "expense" ? "Expense" : kind === "capital" ? "Capital in" : "Drawing"} ${inr(row.amount_inr)} · ${row.description}`);
  }
  paths();
}

export async function deleteTxn(id: string) {
  const me = await assertFounder();
  const t = await one<{ description: string; amount_inr: string }>("delete from transactions where id = $1 returning description, amount_inr", [id]);
  if (t) await audit(me.id, "txn.delete", "transaction", id, `Deleted transaction ${inr(Number(t.amount_inr))} · ${t.description}`);
  paths();
}

// ---------------------------------------------------------------- invoices
async function nextNumber(issued: string) {
  const s = await one<{ value: { invoice_prefix?: string } }>("select value from site_settings where key = 'finance'");
  const fy = fyOf(new Date(issued));
  const prefix = s?.value.invoice_prefix || "TBR";
  const n = await one<{ n: number }>("select count(*)::int as n from invoices where number like $1", [`${prefix}/${fy.label}/%`]);
  return `${prefix}/${fy.label}/${String((n?.n ?? 0) + 1).padStart(3, "0")}`;
}

function parseItems(raw: string | null): Item[] {
  try {
    const items = JSON.parse(raw ?? "[]") as Item[];
    return items.filter((i) => i.description?.trim() && Number(i.qty) > 0).map((i) => ({ description: i.description.trim().slice(0, 300), qty: Number(i.qty), rate: Math.max(0, Number(i.rate) || 0) }));
  } catch { return []; }
}

export async function saveInvoice(id: string | null, f: FormData) {
  const me = await assertFounder();
  const items = parseItems(str(f, "items"));
  if (!items.length) throw new Error("Add at least one line item.");
  const subtotal = itemsTotal(items);
  const issued = str(f, "issued_on") ?? new Date().toISOString().slice(0, 10);
  const row = {
    org_id: str(f, "org_id"), lead_id: str(f, "lead_id"), event_id: str(f, "event_id"), description: items[0].description, items: jsonb(items), amount_inr: subtotal,
    gst_rate: str(f, "tax_mode") === "none" ? 0 : 0.18, tax_mode: str(f, "tax_mode") ?? "none", issued_on: issued, due_on: str(f, "due_on"), notes: str(f, "notes"),
    bill_to: { name: str(f, "bill_name"), address: str(f, "bill_address"), gstin: str(f, "bill_gstin"), email: str(f, "bill_email"), state: str(f, "bill_state") },
  };
  if (id) {
    await update("invoices", id, row);
    revalidatePath(`/admin/finance/invoices/${id}`);
    paths();
    return;
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const inv = await insert<{ id: string; number: string }>("invoices", { ...row, number: await nextNumber(issued), status: "draft", created_by: me.id }, "id, number");
      await audit(me.id, "invoice.create", "invoice", inv.id, `Invoice ${inv.number} for ${row.bill_to.name ?? "client"} · ${inr(subtotal)} + tax`);
      paths();
      redirect(`/admin/finance/invoices/${inv.id}`);
    } catch (e) {
      if (!/duplicate|unique/i.test((e as Error).message)) throw e;
    }
  }
  throw new Error("Couldn't allocate an invoice number. Try again.");
}

export async function setInvoiceStatus(id: string, status: string) {
  const me = await assertFounder();
  if (!["draft", "sent", "void"].includes(status)) return;
  const inv = await one<{ number: string }>("update invoices set status = $1 where id = $2 returning number", [status, id]);
  if (inv) await audit(me.id, `invoice.${status}`, "invoice", id, `Invoice ${inv.number} marked ${status}`);
  revalidatePath(`/admin/finance/invoices/${id}`);
  paths();
}

export async function recordPayment(id: string, f: FormData) {
  const me = await assertFounder();
  const inv = await one<{ number: string; amount_inr: string; tax_mode: string; gst_rate: string; paid_inr: string; org_id: string | null; lead_id: string | null; event_id: string | null; bill_to: { name?: string } }>(
    "select number, amount_inr, tax_mode, gst_rate, paid_inr, org_id, lead_id, event_id, bill_to from invoices where id = $1", [id]);
  if (!inv) throw new Error("Invoice not found.");
  const paid = money(f, "amount");
  if (!paid) throw new Error("Enter the amount received.");
  const sub = Number(inv.amount_inr);
  const t = taxes(sub, inv.tax_mode, Number(inv.gst_rate) || 0.18);
  const total = sub + t.cgst + t.sgst + t.igst;
  const gstShare = total ? +(paid * ((total - sub) / total)).toFixed(2) : 0;
  await insert("transactions", {
    kind: "income", occurred_on: str(f, "received_on") ?? new Date().toISOString().slice(0, 10), category: str(f, "category") ?? "Sponsorship",
    description: `Payment for invoice ${inv.number}`, amount_inr: +(paid - gstShare).toFixed(2), gst_inr: gstShare, method: str(f, "method") ?? "bank",
    reference: str(f, "reference"), counterparty: inv.bill_to?.name ?? null, org_id: inv.org_id, lead_id: inv.lead_id, event_id: inv.event_id, invoice_id: id, created_by: me.id,
  }, "id");
  const newPaid = Number(inv.paid_inr) + paid;
  await q("update invoices set paid_inr = $1, status = $2 where id = $3", [newPaid, newPaid + 0.5 >= total ? "paid" : "part_paid", id]);
  // A paid sponsorship invoice also clears the matching deal.
  if (inv.lead_id) await q("update sponsorships set cleared_inr = least(amount_inr, cleared_inr + $1) where lead_id = $2 and status <> 'cancelled'", [+(paid - gstShare).toFixed(2), inv.lead_id]);
  await audit(me.id, "invoice.payment", "invoice", id, `Received ${inr(paid)} against ${inv.number}`);
  revalidatePath(`/admin/finance/invoices/${id}`);
  paths();
  revalidatePath("/admin");
}

export async function emailInvoice(id: string) {
  const me = await assertFounder();
  const inv = await one<{ number: string; public_token: string; bill_to: { name?: string; email?: string }; due_on: string | null }>("select number, public_token, bill_to, due_on from invoices where id = $1", [id]);
  if (!inv?.bill_to?.email) throw new Error("Add the client's email under Bill to first.");
  const link = `${siteUrl}/invoice/${inv.public_token}`;
  const r = renderEmail({
    preheader: `Invoice ${inv.number} from The Believing Room`, eyebrow: "Invoice", title: `Invoice ${inv.number}`,
    blocks: [
      { t: "p", text: `Dear ${inv.bill_to.name ?? "Sir/Ma'am"},\n\nPlease find invoice ${inv.number} at the link below. You can view, print or save it as a PDF.${inv.due_on ? ` Payment is due by ${new Date(inv.due_on).toLocaleDateString("en-IN", { dateStyle: "long" })}.` : ""}` },
      { t: "button", label: "View invoice", href: link },
      { t: "p", text: "Thank you for partnering with The Believing Room." },
    ],
  });
  const res = await sendMail(inv.bill_to.email, { subject: `Invoice ${inv.number} · The Believing Room`, ...r, template: "invoice" }, { sentBy: me.id });
  if (!res.ok) throw new Error(res.error ?? "Couldn't send.");
  await q("update invoices set status = case when status = 'draft' then 'sent' else status end where id = $1", [id]);
  await audit(me.id, "invoice.email", "invoice", id, `Emailed invoice ${inv.number} to ${inv.bill_to.email}`);
  revalidatePath(`/admin/finance/invoices/${id}`);
}

// ---------------------------------------------------------------- budgets and settings
export async function saveBudget(f: FormData) {
  await assertFounder();
  const month = `${str(f, "month") ?? new Date().toISOString().slice(0, 7)}-01`;
  await q(`insert into budgets (month, category, amount_inr, event_id) values ($1, $2, $3, $4)
           on conflict (month, category, event_id) do update set amount_inr = excluded.amount_inr`, [month, str(f, "category"), money(f, "amount_inr"), str(f, "event_id")]);
  revalidatePath("/admin/finance/budgets");
}
export async function deleteBudget(id: string) {
  await assertFounder();
  await q("delete from budgets where id = $1", [id]);
  revalidatePath("/admin/finance/budgets");
}

export async function saveFinanceSettings(f: FormData) {
  const me = await assertFounder();
  const keys = ["legal_name", "address", "gstin", "pan", "state", "bank", "upi", "invoice_prefix"];
  const value = Object.fromEntries(keys.map((k) => [k, str(f, k) ?? ""]));
  await q("insert into site_settings (key, value) values ('finance', $1) on conflict (key) do update set value = excluded.value, updated_at = now()", [JSON.stringify(value)]);
  await audit(me.id, "finance.settings", "settings", null, "Updated company details for invoices");
  revalidatePath("/admin/finance/settings");
}
