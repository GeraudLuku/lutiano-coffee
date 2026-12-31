import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/legal-page";
import { legalOnly, useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";
import { terms } from "@/lib/translations/legal";

export const Route = createFileRoute("/terms")({
  loader: legalOnly,
  head: pageHead("/terms", "terms"),
  component: Terms,
});

function Terms() {
  const { t } = useI18n();
  return <LegalPage company title={t.seo.terms[0]} sections={terms} />;
}
