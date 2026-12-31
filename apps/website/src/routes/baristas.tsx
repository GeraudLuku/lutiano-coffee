import { createFileRoute } from "@tanstack/react-router";
import { MobileBand, PageIntro, TextCards } from "@/components/site/shared";
import { img } from "@/lib/assets";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/baristas")({
  head: pageHead("/baristas", "baristas"),
  component: Baristas,
});

function Baristas() {
  const { t } = useI18n();
  return (
    <>
      <PageIntro title={t.baristas.title} text={t.baristas.text} />
      <div className="content page-end">
        <img className="wide-photo" src={img.barista} alt={t.home.teamAlt} />
        <TextCards cards={t.baristas.cards} />
      </div>
      <MobileBand />
    </>
  );
}
