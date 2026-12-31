import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/site/legal-page";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";
import { deleteAccount } from "@/lib/translations/legal";

export const Route = createFileRoute("/delete-account")({
  head: pageHead("/delete-account", "deleteAccount"),
  component: DeleteAccount,
});

function DeleteAccount() {
  const { t } = useI18n();
  return <LegalPage title={t.seo.deleteAccount[0]} sections={deleteAccount} />;
}
