import { createFileRoute } from "@tanstack/react-router";
import { SalesPoints } from "@/components/site/sales-points";
import { PageIntro, Unavailable } from "@/components/site/shared";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";
import { getSalesPoints } from "@/lib/site.functions";

export const Route = createFileRoute("/find-us")({
  loader: () => getSalesPoints(),
  head: pageHead("/find-us", "findUs"),
  component: FindUs,
});

function FindUs() {
  const { t } = useI18n();
  const points = Route.useLoaderData();
  return (
    <>
      <PageIntro title={t.findUs.title} text={t.findUs.text} />
      <div className="content page-end">
        {points ? <SalesPoints points={points} /> : <Unavailable />}
      </div>
    </>
  );
}
