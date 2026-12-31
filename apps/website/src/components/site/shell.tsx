import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STORES } from "@/lib/config";
import { useI18n, useSite } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { ContactList, Logo } from "./shared";

const LANGS: Lang[] = ["fr", "en"];
const SOCIAL = [
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const { links, legalReady, phone } = useSite();
  const [open, setOpen] = useState(false);
  const main = [
    ["/products", t.nav.products],
    ["/find-us", t.nav.findUs],
    ["/baristas", t.nav.baristas],
    ["/events", t.nav.events],
    ["/about", t.nav.about],
    ["/get-the-app", t.nav.app],
  ] as const;
  const help = [
    ["/support", t.nav.support],
    ["/book-a-barista", t.nav.book],
    ...(legalReady
      ? ([
          ["/terms", t.nav.terms],
          ["/privacy", t.nav.privacy],
        ] as const)
      : []),
    ["/delete-account", t.nav.deleteAccount],
    ["/licenses", t.seo.licenses[0]],
  ] as const;
  const socials = SOCIAL.filter(([key]) => links[key]);

  return (
    <>
      <a className="skip-link" href="#main">
        {t.nav.skip}
      </a>
      <header className="site-header">
        <Link to="/" aria-label={`LUTIANO, ${t.nav.home}`}>
          <Logo />
        </Link>
        <nav className="desktop-nav">
          {main.map(([to, label]) => (
            <Link key={to} to={to} activeProps={{ className: "nav-active" }}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <div className="language" role="group" aria-label={t.nav.language}>
            {LANGS.map((l) => (
              <Button
                key={l}
                variant="ghost"
                size="sm"
                lang={l}
                aria-pressed={lang === l}
                onClick={() => setLang(l)}
              >
                {l.toUpperCase()}
              </Button>
            ))}
          </div>
          <Button asChild className="header-plan">
            <Link to="/events">
              {t.nav.plan}
              <ArrowUpRight />
            </Link>
          </Button>
          <Button
            className="mobile-menu"
            variant="ghost"
            size="icon"
            aria-expanded={open}
            aria-label={open ? t.nav.close : t.nav.menu}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </header>
      {open && (
        <nav className="mobile-nav">
          {main.map(([to, label]) => (
            <Link key={to} to={to} onClick={() => setOpen(false)}>
              {label}
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </nav>
      )}
      <main id="main">{children}</main>
      <footer className="site-footer">
        <div className="content footer-grid">
          <div>
            <Logo />
            <p className="mt-5 text-primary">{t.common.slogan.join(" ")}</p>
          </div>
          <nav aria-labelledby="footer-explore">
            <h3 id="footer-explore">{t.footer.explore}</h3>
            {main.map(([to, label]) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
          </nav>
          <nav aria-labelledby="footer-help">
            <h3 id="footer-help">{t.footer.help}</h3>
            {help.map(([to, label]) => (
              <Link key={to} to={to}>
                {label}
              </Link>
            ))}
          </nav>
          <div>
            <ContactList />
            {socials.length > 0 && (
              <p className="socials">
                {socials.map(([key, label]) => (
                  <a key={key} href={links[key] ?? ""} target="_blank" rel="noopener noreferrer">
                    {label}
                  </a>
                ))}
              </p>
            )}
          </div>
        </div>
        <div className="content footer-bottom">
          <span>
            © {new Date().getFullYear()} LUTIANO. {t.footer.rights}
          </span>
        </div>
      </footer>
      {phone && (
        <div className="app-bar">
          <Button asChild>
            <a href={STORES[phone]}>{t.app.install}</a>
          </Button>
        </div>
      )}
    </>
  );
}
