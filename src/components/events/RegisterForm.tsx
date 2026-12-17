"use client";

import { useState } from "react";
import { LiquidButton } from "@/components/liquid/LiquidButton";
import { Check, FormAlert, Honeypot, SelectField, SuccessPanel, TextArea, TextField, postJson, readForm, type Errors } from "@/components/forms/ui";

export function RegisterForm({ slug, approval }: { slug: string; approval: boolean }) {
  const [errors, setErrors] = useState<Errors>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [done, setDone] = useState<{ ref: string; approved: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setAlert(null); setErrors({});
    const r = await postJson(`/api/events/${slug}/register`, readForm(e.currentTarget));
    setBusy(false);
    if (r.ok) return setDone({ ref: r.data.ref ?? "", approved: (r.data as { approved?: boolean }).approved ?? false });
    if (r.data.fields) setErrors(r.data.fields);
    setAlert(r.data.message ?? "Please check the highlighted fields.");
  }

  if (done) return (
    <SuccessPanel title={done.approved ? "You're in." : "Request received."}>
      <p>Reference <b>{done.ref}</b>.</p>
      <p>{done.approved ? "Your confirmation and entry QR code are on their way to your inbox." : "Our team reviews every request. If approved, you will receive a confirmation with your entry QR code."}</p>
    </SuccessPanel>
  );

  return (
    <form onSubmit={submit} noValidate className="glass glass-frost relative grid gap-5 p-6 sm:p-8 [--r:1.6rem]">
      <div><p className="eyebrow">{approval ? "By invitation" : "Free registration"}</p><h2 className="display mt-2 text-3xl">{approval ? "Request an invitation" : "Register"}</h2></div>
      {alert && <FormAlert>{alert}</FormAlert>}
      <Honeypot />
      <TextField name="fullName" label="Full name" required autoComplete="name" error={errors.fullName} />
      <TextField name="email" label="Work email" type="email" required autoComplete="email" inputMode="email" error={errors.email} />
      <TextField name="phone" label="Mobile" type="tel" autoComplete="tel" inputMode="tel" error={errors.phone} />
      <TextField name="organisation" label="Institution or company" required autoComplete="organization" error={errors.organisation} />
      <TextField name="designation" label="Designation" required autoComplete="organization-title" error={errors.designation} />
      <SelectField name="kind" label="You are attending as" required error={errors.kind} options={[
        { value: "delegate", label: "University leader / faculty" }, { value: "sponsor_guest", label: "Corporate / HR leader" }, { value: "media", label: "Media" }, { value: "audience", label: "Other" },
      ]} />
      <TextArea name="interests" label="What would you most like to discuss? (optional)" rows={3} maxLength={500} error={errors.interests} />
      <TextField name="dietary" label="Dietary needs (optional)" error={errors.dietary} />
      <TextField name="accessibility" label="Accessibility needs (optional)" error={errors.accessibility} />
      <Check name="consentPrivacy" required error={errors.consentPrivacy}>I agree to the <a href="/privacy" className="underline">privacy notice</a>.</Check>
      <Check name="consentFilming">I understand parts of the event may be photographed or filmed.</Check>
      <Check name="consentUpdates">Send me occasional updates about future events.</Check>
      <Check name="consentWhatsapp">I&apos;m happy to get event reminders and updates on WhatsApp at the number above. Reply STOP at any time.</Check>
      <LiquidButton type="submit" variant="primary" size="lg" disabled={busy}>{busy ? "Sending…" : approval ? "Request invitation" : "Register"}</LiquidButton>
    </form>
  );
}
