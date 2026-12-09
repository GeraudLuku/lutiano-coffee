/** "1 Oct – 31 Oct 2026" style label for a monthly period, in the given locale. */
export const periodLabel = (startsOn: string, endsOn: string, locale = 'en-GB') => {
  const d = (s: string, y: boolean) => new Date(`${s}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(y ? { year: 'numeric' } : {}) });
  return `${d(startsOn, false)} – ${d(endsOn, true)}`;
};
