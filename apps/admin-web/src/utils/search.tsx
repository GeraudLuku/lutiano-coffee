import { Fragment, type ReactNode } from 'react';
import type { TFunction } from 'i18next';

/** Where each search type opens. Types a role cannot reach are simply never returned. Labels are translated under search.types. */
export const SEARCH_TYPES: Record<string, { to: (id: string) => string }> = {
  PRODUCT: { to: id => `/products/${id}` },
  CATEGORY: { to: () => '/products/categories' },
  ADDON: { to: () => '/products/addons' },
  OPERATION: { to: id => `/locations/${id}` },
  SALE: { to: id => `/sales/${id}` },
  PAYMENT: { to: id => `/payments/${id}` },
  REFUND: { to: id => `/sales/refunds/${id}` },
  STAFF: { to: id => `/users/${id}` },
  CUSTOMER: { to: id => `/loyalty/members/${id}` },
  PAYOUT: { to: id => `/payouts/${id}` },
  PAYOUT_DESTINATION: { to: () => '/payouts?tab=numbers' },
  TARGET: { to: () => '/targets' },
  CASH_OUTFLOW: { to: () => '/sales/shifts' },
  CASH_REMITTANCE: { to: () => '/sales/shifts' },
  STOCKTAKE: { to: id => `/inventory/stocktakes/${id}` },
  ADJUSTMENT: { to: () => '/inventory' },
  REWARD: { to: () => '/loyalty' },
  EARNING_RULE: { to: () => '/loyalty' },
  REDEMPTION: { to: () => '/loyalty' },
  POINTS_ADJUSTMENT: { to: () => '/loyalty' },
};

/** The translated name of a search type; an unknown type is shown as it came. */
export const searchLabel = (t: TFunction, type: string) => (SEARCH_TYPES[type] ? t(`search.types.${type}`) : type);
export const searchTarget = (type: string, id: string) => (SEARCH_TYPES[type]?.to ?? (() => '/'))(id);

const unescape = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&#x2F;/g, '/').replace(/&amp;/g, '&');

/** The server's highlighted title as React nodes: only <mark> is honoured, everything else is plain text (never injected as HTML). */
export function Highlighted({ html, fallback }: { html: string | null; fallback: string }): ReactNode {
  if (!html) return fallback;
  return html.split(/(<mark>.*?<\/mark>)/g).map((part, i) =>
    part.startsWith('<mark>') ? <mark key={i}>{unescape(part.slice(6, -7))}</mark> : <Fragment key={i}>{unescape(part)}</Fragment>);
}
