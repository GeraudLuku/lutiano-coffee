import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/legal-page";
import { legalOnly, useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";
import { privacy } from "@/lib/translations/legal";

export const Route = createFileRoute("/privacy")({
  loader: legalOnly,
  head: pageHead("/privacy", "privacy"),
  component: Privacy,
});

function Privacy() {
  const { t } = useI18n();
  return <LegalPage company title={t.seo.privacy[0]} sections={privacy} />;
}
