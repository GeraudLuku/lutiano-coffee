import { COMPANY, LEGAL_UPDATED, isDraft } from "@/lib/company";
import { useI18n } from "@/lib/i18n";
import type { LegalSection } from "@/lib/translations/legal";
import type { Lang } from "@/lib/types";
import { PageIntro } from "./shared";

/** A long text in sections. {@code company}: it names the company, so it is a draft until company.ts is complete. */
export function LegalPage({
  title,
  sections,
  company = false,
}: {
  title: string;
  sections: Record<Lang, LegalSection[]>;
  company?: boolean;
}) {
  const { t, lang } = useI18n();
  const fill = (text: string) =>
    text.replace(
      /\{(\w+)\}/g,
      (_, key: string) => COMPANY[key as keyof typeof COMPANY] ?? `[${t.legal.toComplete}]`,
    );
  return (
    <>
      <PageIntro title={title} />
      <div className="content legal">
        {company && (
          <p className="text-sm">
            {t.legal.updated}
            {t.common.colon}
            {LEGAL_UPDATED.split("-").reverse().join("/")}
          </p>
        )}
        {company && isDraft && (
          <p className="notice" role="note">
            {t.legal.draft}
          </p>
        )}
        {sections[lang].map(([heading, ...paragraphs]) => {
          const items = paragraphs.filter((p) => p.startsWith("- "));
          const first = paragraphs.findIndex((p) => p.startsWith("- "));
          const before = paragraphs.slice(0, items.length ? first : undefined);
          const after = items.length ? paragraphs.slice(first + items.length) : [];
          return (
            <section key={heading}>
              <h2>{heading}</h2>
              {before.map((p) => (
                <p key={p}>{fill(p)}</p>
              ))}
              {items.length > 0 && (
                <ul>
                  {items.map((p) => (
                    <li key={p}>{fill(p.slice(2))}</li>
                  ))}
                </ul>
              )}
              {after.map((p) => (
                <p key={p}>{fill(p)}</p>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
