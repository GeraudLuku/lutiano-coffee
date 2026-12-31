import { createFileRoute } from "@tanstack/react-router";
import { PageIntro } from "@/components/site/shared";
import { useI18n } from "@/lib/i18n";
import { LICENSES } from "@/lib/licenses";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/licenses")({
  head: pageHead("/licenses", "licenses"),
  component: Licenses,
});

function Licenses() {
  const { t } = useI18n();
  return (
    <>
      <PageIntro title={t.seo.licenses[0]} text={t.licenses.text} />
      <div className="content legal">
        {(["app", "website"] as const).map((part) => (
          <section key={part}>
            <h2>{t.licenses[part]}</h2>
            <ul className="license-list">
              {LICENSES[part].map(([name, license, url]) => (
                <li key={name}>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {name}
                  </a>
                  <span>{license}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p>{t.licenses.trademarks}</p>
      </div>
    </>
  );
}
