import { createFileRoute } from "@tanstack/react-router";
import { FullMenu } from "@/components/site/menu";
import { PageIntro, Unavailable } from "@/components/site/shared";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";
import { getCatalogue } from "@/lib/site.functions";

export const Route = createFileRoute("/products")({
  loader: () => getCatalogue(),
  head: pageHead("/products", "products"),
  component: Products,
});

function Products() {
  const { t } = useI18n();
  const catalogue = Route.useLoaderData();
  return (
    <>
      <PageIntro title={t.products.title} text={t.products.text} />
      <div className="content page-end">
        {catalogue ? <FullMenu {...catalogue} /> : <Unavailable />}
      </div>
    </>
  );
}
