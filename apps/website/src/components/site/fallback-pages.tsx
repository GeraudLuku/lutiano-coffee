/** The pages shown when an address doesn't exist or a page fails, inside the usual header and footer. */
import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="fallback content">
      <p className="fallback-code">404</p>
      <h1>{t.notFound.title}</h1>
      <p>{t.notFound.text}</p>
      <Button asChild>
        <Link to="/">{t.notFound.home}</Link>
      </Button>
    </div>
  );
}

export function FailedPage({ reset }: ErrorComponentProps) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <div className="fallback content">
      <h1>{t.failed.title}</h1>
      <p>{t.failed.text}</p>
      <Button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        {t.common.retry}
      </Button>
      <Button asChild variant="outline">
        <a href="/">{t.notFound.home}</a>
      </Button>
    </div>
  );
}
