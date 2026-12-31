import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppBand } from "@/components/site/app-landing";
import { ProductGrid } from "@/components/site/menu";
import {
  MobileBand,
  SectionHeading,
  Tagline,
  TeamBand,
  Unavailable,
} from "@/components/site/shared";
import { img } from "@/lib/assets";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/seo";
import { getFeatured } from "@/lib/site.functions";

export const Route = createFileRoute("/")({
  loader: () => getFeatured(),
  head: pageHead("/", "home"),
  component: Home,
});

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

/** The video over the photo, only for a visitor whose connection can afford it and who accepts movement. */
function HeroVideo() {
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: Connection };
    const slow = connection?.saveData || (connection?.effectiveType ?? "4g") !== "4g";
    setPlay(!slow && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  if (!play) return null;
  return <video src={img.heroVideo} autoPlay muted loop playsInline aria-hidden />;
}

function Home() {
  const { t } = useI18n();
  const products = Route.useLoaderData();
  const events = [
    [img.corporate, t.eventCats.corporate],
    [img.private, t.eventCats.private],
    [img.social, t.eventCats.social],
  ] as const;
  return (
    <>
      <section className="hero">
        <div className="hero-media">
          <img src={img.hero} alt={t.home.heroAlt} fetchPriority="high" />
          <HeroVideo />
        </div>
        <div className="content hero-content">
          <Tagline />
          <h1>
            {t.common.slogan[0]}
            <br />
            <span>{t.common.slogan[1]}</span>
          </h1>
          <p className="hero-copy">{t.home.text}</p>
          <div className="hero-buttons">
            <Button asChild>
              <Link to="/products">
                {t.home.ctaMenu}
                <ArrowUpRight />
              </Link>
            </Button>
            <Button asChild variant="outline" className="hero-secondary">
              <Link to="/events">
                {t.home.ctaEvent}
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>
      <div className="ticker" aria-hidden>
        {[t.nav.products, t.nav.findUs, t.nav.events, t.home.mobileKicker].map((label) => (
          <span key={label}>
            {label.toUpperCase()}
            <Sparkles />
          </span>
        ))}
      </div>
      <section className="content section">
        <SectionHeading eyebrow={t.home.menuKicker} title={t.home.menuTitle}>
          <Button asChild variant="ghost">
            <Link to="/products">
              {t.home.fullMenu}
              <ArrowUpRight />
            </Link>
          </Button>
        </SectionHeading>
        {products ? <ProductGrid products={products} /> : <Unavailable />}
      </section>
      <TeamBand />
      <section className="content section">
        <SectionHeading eyebrow={t.nav.events} title={t.home.eventsTitle}>
          <Button asChild>
            <Link to="/events">
              {t.nav.plan}
              <ArrowUpRight />
            </Link>
          </Button>
        </SectionHeading>
        <p className="lead">{t.home.eventsText}</p>
        <div className="event-grid">
          {events.map(([image, label]) => (
            <Link className="event-item" to="/events" key={label}>
              <img src={image} alt="" loading="lazy" />
              <h3>
                {label} <ArrowUpRight className="inline" size={21} />
              </h3>
            </Link>
          ))}
        </div>
      </section>
      <MobileBand />
      <section className="content section find-band">
        <div>
          <h2>{t.home.findTitle}</h2>
          <p className="lead">{t.home.findText}</p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/find-us">
            {t.home.findCta}
            <ArrowUpRight />
          </Link>
        </Button>
      </section>
      <AppBand />
    </>
  );
}
