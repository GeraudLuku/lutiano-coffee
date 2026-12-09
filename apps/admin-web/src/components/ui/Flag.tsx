import { useId } from 'react';
import type { Language } from '../../i18n/detect';

/**
 * A language flag drawn as SVG, so it looks the same on every computer (emoji flags show as two letters on Windows).
 * English is the Union Jack, French the tricolour.
 */
export function Flag({ code }: { code: Language }) {
  const id = useId();
  if (code === 'fr') {
    return (
      <svg className="flag" width="28" height="19" viewBox="0 0 3 2" aria-hidden="true" focusable="false">
        <rect width="1" height="2" fill="#002395" />
        <rect x="1" width="1" height="2" fill="#ffffff" />
        <rect x="2" width="1" height="2" fill="#ED2939" />
      </svg>
    );
  }
  return (
    <svg className="flag" width="28" height="19" viewBox="0 0 60 30" aria-hidden="true" focusable="false">
      <clipPath id={`${id}-s`}><path d="M0,0 v30 h60 v-30 z" /></clipPath>
      <clipPath id={`${id}-t`}><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" /></clipPath>
      <g clipPath={`url(#${id}-s)`}>
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#ffffff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}-t)`} stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#ffffff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}
