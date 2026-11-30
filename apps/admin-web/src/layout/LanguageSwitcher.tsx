import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Flag } from '../components/ui/Flag';
import { useOutsideClick } from '../hooks/useOutsideClick';
import { LANGUAGES, type Language } from '../i18n/detect';

/** Each language named in itself, as the list shows it. */
const NAMES: Record<Language, string> = { en: 'English', fr: 'Français' };

/** Top-bar switcher: the current flag in a pill, and a list of languages with a check on the current one. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const { setLanguage } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClick(ref, useCallback(() => setOpen(false), []));
  const current: Language = i18n.resolvedLanguage === 'fr' ? 'fr' : 'en';

  return (
    <div className="lang-switch" ref={ref}>
      <button className="lang-pill" aria-haspopup="listbox" aria-expanded={open} aria-label={t('language.label')} onClick={() => setOpen(o => !o)}>
        <Flag code={current} />
        {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
      </button>
      {open && (
        <div className="dropdown lang-list" role="listbox" aria-label={t('language.label')}>
          {LANGUAGES.map(l => (
            <button key={l} role="option" aria-selected={l === current} onClick={() => { setOpen(false); void setLanguage(l); }}>
              <Flag code={l} />
              <span>{NAMES[l].toUpperCase()}</span>
              {l === current && <Check size={18} className="lang-check" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
