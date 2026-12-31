import type { ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { ArrowUpRight, Coffee, Mail, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { img } from "@/lib/assets";
import { useI18n, useSite } from "@/lib/i18n";

const TAGLINE = "SIP & SMILE";

export function Logo() {
  return (
    <span className="logo">
      <img src={img.logo} alt="LUTIANO" width={150} height={64} />
      <small>{TAGLINE}</small>
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && (
          <p className="eyebrow">
            <Coffee size={15} aria-hidden />
            {eyebrow}
          </p>
        )}
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}

/** The small line above a page's title. */
export const Tagline = () => <p className="eyebrow">LUTIANO • {TAGLINE}</p>;

export function PageIntro({ title, text }: { title: string; text?: string }) {
  return (
    <div className="page-intro content">
      <Tagline />
      <h1>{title}</h1>
      {text && <p>{text}</p>}
    </div>
  );
}

/** Shown in place of a list the API could not give. */
export function Unavailable() {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <div className="notice" role="status">
      <p>{t.common.unavailable}</p>
      <Button variant="outline" onClick={() => void router.invalidate()}>
        {t.common.retry}
      </Button>
    </div>
  );
}

/** How to reach the team, from the business details in the admin portal. Nothing when none is filled in. */
export function ContactList() {
  const { t } = useI18n();
  const { phone, email, address } = useSite().business;
  if (!phone && !email && !address) return null;
  return (
    <ul className="contact-list">
      {phone && (
        <li>
          <Phone size={16} aria-label={t.support.call} />
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a>
        </li>
      )}
      {email && (
        <li>
          <Mail size={16} aria-label={t.support.email} />
          <a href={`mailto:${email}`}>{email}</a>
        </li>
      )}
      {address && (
        <li>
          <MapPin size={16} aria-label={t.support.address} />
          <span>{address}</span>
        </li>
      )}
    </ul>
  );
}

/** A dark band with a photo on one side and a message with its button on the other. */
function PhotoBand({
  image,
  alt,
  eyebrow,
  title,
  text,
  to,
  cta,
  reverse = false,
}: {
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  text: string;
  to: "/baristas" | "/book-a-barista";
  cta: string;
  reverse?: boolean;
}) {
  return (
    <section className={reverse ? "photo-band reverse" : "photo-band"}>
      <img src={image} alt={alt} loading="lazy" />
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p>{text}</p>
        <Button asChild>
          <Link to={to}>
            {cta}
            <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}

/** The team, leading to its page. */
export function TeamBand() {
  const { t } = useI18n();
  return (
    <PhotoBand
      image={img.barista}
      alt={t.home.teamAlt}
      eyebrow={t.home.teamKicker}
      title={t.home.teamTitle}
      text={t.home.teamText}
      to="/baristas"
      cta={t.home.teamCta}
    />
  );
}

/** The mobile baristas, leading to the request form. */
export function MobileBand() {
  const { t } = useI18n();
  return (
    <PhotoBand
      reverse
      image={img.cart}
      alt={t.home.mobileAlt}
      eyebrow={t.home.mobileKicker}
      title={t.home.mobileTitle}
      text={t.home.mobileText}
      to="/book-a-barista"
      cta={t.home.mobileCta}
    />
  );
}

/** Titled texts side by side. */
export function TextCards({ cards }: { cards: string[][] }) {
  return (
    <ul className="text-cards">
      {cards.map(([title, text]) => (
        <li key={title}>
          <h2>{title}</h2>
          <p>{text}</p>
        </li>
      ))}
    </ul>
  );
}
