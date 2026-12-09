import i18n, { dateLocale as locale } from '../i18n';
/** Display formatting. Business time zone is Africa/Douala; money is whole FCFA (XAF). Dates follow the page language. */
const TZ = 'Africa/Douala';
const nf = { format: (n: number) => new Intl.NumberFormat(locale().replace('GB', 'US')).format(n) };

export const xaf = (v: unknown) => `${nf.format(Number(v ?? 0))} XAF`;
export const num = (v: unknown) => nf.format(Number(v ?? 0));
/** Money with an explicit + for gains (variances, adjustments). */
export const signedXaf = (v: number) => `${v > 0 ? '+' : ''}${xaf(v)}`;
export const compact = (v: number) =>
  v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}M` : v >= 1000 ? `${Math.round(v / 1000)}K` : String(v);

export function dateTime(v?: string | null) {
  if (!v) return '—';
  return new Date(v).toLocaleString(locale(), { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function date(v?: string | null) {
  if (!v) return '—';
  return new Date(v).toLocaleDateString(locale(), { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' });
}
export function time(v?: string | null) {
  if (!v) return '—';
  return new Date(v).toLocaleTimeString(locale(), { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}
export function ago(v?: string | null) {
  if (!v) return '—';
  const s = Math.max(0, (Date.now() - new Date(v).getTime()) / 1000);
  if (s < 60) return i18n.t('time.justNow');
  if (s < 3600) return i18n.t('time.minutes', { count: Math.floor(s / 60) });
  if (s < 86400) return i18n.t('time.hours', { count: Math.floor(s / 3600) });
  if (s < 86400 * 7) return i18n.t('time.days', { count: Math.floor(s / 86400) });
  return date(v);
}
/** A Douala calendar date as YYYY-MM-DD, offset by whole days from today. */
export function doualaDate(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 86400000).toLocaleDateString('en-CA', { timeZone: TZ });
}
/** "December 2026" / "décembre 2026" for the month a period starts in (YYYY-MM-DD or an ISO timestamp). */
export const monthYear = (startsOn: string) => new Date(`${startsOn.slice(0, 10)}T12:00:00Z`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
export const shortDay =(iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale(), { day: '2-digit', month: 'short' });
export const initials = (name?: string) => (name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('');

export function deltaPct(current: number, previous: number): number | null {
  return previous ? ((current - previous) / previous) * 100 : null;
}
/** "PRODUCT_CREATED" -> "Product created" */
export const humanize = (code: string) => code.toLowerCase().replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
