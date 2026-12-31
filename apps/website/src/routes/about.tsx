import { createFileRoute } from "@tanstack/react-router";
import { PageIntro, TeamBand, TextCards } from "@/components/site/shared";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  head: pageHead("/about", "about"),
  component: About,
});

function About() {
  const { t } = useI18n();
  return (
    <>
      <PageIntro title={t.about.title} text={t.about.text} />
      <div className="content page-end">
        <TextCards cards={t.about.sections} />
      </div>
      <TeamBand />
    </>
  );
}
