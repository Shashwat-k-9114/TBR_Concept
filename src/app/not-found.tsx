import { PageShell } from "@/components/layout/PageShell";
import { LiquidButton } from "@/components/liquid/LiquidButton";

export default function NotFound() {
  return (
    <>
    {/* Tells the analytics script this was a missing page, so the team can add a redirect. */}
    <meta name="tbr-404" content="1" />
    <PageShell
      eyebrow="404"
      title={<>This page isn’t <em>on the program.</em></>}
      lede="The link may be old, or the content isn’t published yet."
      actions={<LiquidButton href="/" variant="primary" size="lg">Back to the stage</LiquidButton>}
    />
    </>
  );
}
