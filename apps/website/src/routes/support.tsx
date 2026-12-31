import { createFileRoute } from "@tanstack/react-router";
import { ContactList, PageIntro } from "@/components/site/shared";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/support")({
  head: pageHead("/support", "support"),
  component: Support,
});

function Support() {
  const { t } = useI18n();
  return (
    <>
      <PageIntro title={t.support.title} text={t.support.text} />
      <div className="content page-end workflow-layout">
        <section>
          <h2 className="faq-title">{t.support.faqTitle}</h2>
          {t.support.faq.map(([question, answer]) => (
            <details className="faq" key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
        <aside className="summary-panel">
          <h2>{t.support.contactTitle}</h2>
          <ContactList />
          <p className="text-sm">{t.support.inApp}</p>
        </aside>
      </div>
    </>
  );
}
