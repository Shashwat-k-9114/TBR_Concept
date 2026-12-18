import { requireFounder } from "@/lib/auth";
import { one } from "@/lib/db/sql";
import { saveFinanceSettings } from "@/lib/actions/finance";
import { Field, Head } from "@/components/console/ui";
import { FinanceTabs } from "../tabs";
import { Submit } from "@/components/console/Buttons";

export const dynamic = "force-dynamic";

export default async function FinanceSettings() {
  await requireFounder();
  const v = (await one<{ value: Record<string, string> }>("select value from site_settings where key = 'finance'"))?.value ?? {};
  return (
    <>
      <Head help="invoice" eyebrow="Founders only" title="Company details" lede="What appears on every invoice. Add the GSTIN once the LLP is registered for GST; until then invoices go out without GST." />
      <FinanceTabs current="/admin/finance/settings" />
      <form action={saveFinanceSettings} className="con-card con-form" style={{ maxWidth: 760 }}>
        <Field label="Legal name"><input name="legal_name" defaultValue={v.legal_name ?? "The Believing Room LLP"} /></Field>
        <Field label="Registered address"><textarea name="address" rows={3} defaultValue={v.address ?? ""} /></Field>
        <div className="con-form-row">
          <Field label="GSTIN"><input name="gstin" defaultValue={v.gstin ?? ""} maxLength={15} /></Field>
          <Field label="PAN"><input name="pan" defaultValue={v.pan ?? ""} maxLength={10} /></Field>
          <Field label="State"><input name="state" defaultValue={v.state ?? "Delhi"} /></Field>
        </div>
        <Field label="Bank details" hint="Account name, number, IFSC and bank, one per line."><textarea name="bank" rows={4} defaultValue={v.bank ?? ""} /></Field>
        <div className="con-form-row">
          <Field label="UPI ID"><input name="upi" defaultValue={v.upi ?? ""} /></Field>
          <Field label="Invoice prefix" hint="Numbers look like TBR/2026-27/001"><input name="invoice_prefix" defaultValue={v.invoice_prefix ?? "TBR"} maxLength={8} /></Field>
        </div>
        <div><Submit>Save</Submit></div>
      </form>
    </>
  );
}
