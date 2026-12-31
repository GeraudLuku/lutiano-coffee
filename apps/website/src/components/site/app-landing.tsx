import { Link } from "@tanstack/react-router";
import { ArrowUpRight, BellRing, Heart, MapPin, ShoppingBag } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { img } from "@/lib/assets";
import { SITE_URL, STORES } from "@/lib/config";
import { useI18n, useSite } from "@/lib/i18n";
import { SectionHeading } from "./shared";

const WHY_ICONS = [ShoppingBag, MapPin, BellRing, Heart];

function Screen({ name }: { name: "home" | "menu" | "points" }) {
  const { t, lang } = useI18n();
  return (
    <img
      className="phone"
      src={img.appScreen(name, lang)}
      alt={t.app.screens[name]}
      width={480}
      height={1044}
      loading="lazy"
    />
  );
}

/** On a phone, its own store. On a computer, both stores beside a code that opens this page on a phone. */
function StoreButtons() {
  const { t, lang } = useI18n();
  const { phone } = useSite();
  const badge = (store: keyof typeof STORES) => (
    <a className="store-badge" href={STORES[store]}>
      <img src={img.storeBadge[store](lang)} alt={t.app.stores[store]} height={44} />
    </a>
  );
  if (phone) return badge(phone);
  return (
    <div className="download-card">
      <QRCodeSVG value={`${SITE_URL}/get-the-app`} size={132} />
      <div>
        <strong>{t.app.scan}</strong>
        <p>{t.app.scanHint}</p>
        <div className="store-badges">
          {badge("ios")}
          {badge("android")}
        </div>
      </div>
    </div>
  );
}

/** The app in one band: at the end of the home page and at the top of its own page. */
export function AppBand({ main = false }: { main?: boolean }) {
  const { t } = useI18n();
  const Title = main ? "h1" : "h2";
  return (
    <section className="app-band">
      <div className="content app-grid">
        <div>
          <p className="eyebrow">{t.seo.app[0]}</p>
          <Title>{t.app.title}</Title>
          <p className="my-6 max-w-lg">{t.app.text}</p>
          {main ? (
            <StoreButtons />
          ) : (
            <Button asChild variant="secondary">
              <Link to="/get-the-app">
                {t.app.more}
                <ArrowUpRight />
              </Link>
            </Button>
          )}
        </div>
        <Screen name="home" />
      </div>
    </section>
  );
}

export function AppLanding() {
  const { t } = useI18n();
  return (
    <>
      <AppBand main />
      <section className="content section">
        <SectionHeading title={t.app.whyTitle} />
        <ul className="feature-grid">
          {t.app.why.map(([title, text], i) => {
            const Icon = WHY_ICONS[i] ?? ShoppingBag;
            return (
              <li key={title}>
                <Icon aria-hidden />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="how-band">
        <div className="content how-grid">
          <Screen name="menu" />
          <div>
            <h2>{t.app.howTitle}</h2>
            <ol className="how-steps">
              {t.app.how.map(([title, text]) => (
                <li key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
          <Screen name="points" />
        </div>
      </section>
      <section className="content section">
        <SectionHeading title={t.app.rewardsTitle} />
        <p className="lead">{t.app.rewardsText}</p>
        <ol className="reward-steps">
          {t.app.rewardsPoints.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </section>
    </>
  );
}
