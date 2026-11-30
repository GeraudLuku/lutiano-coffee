import type { TFunction } from 'i18next';

export type StockTone = 'green' | 'amber' | 'red';

/** Stock status shared by every stock table: out, low (at or below threshold) or healthy. The label is translated by the caller's t. */
export function stockStatus(quantity: number, threshold: number, t: TFunction): [StockTone, string] {
  if (quantity <= 0) return ['red', t('ui.stock.out')];
  if (quantity <= threshold) return ['amber', t('ui.stock.low')];
  return ['green', t('ui.stock.healthy')];
}
/** Scale for level bars: three times the threshold, or the quantity if larger. */
export const stockScale = (quantity: number, threshold: number) => Math.max(threshold * 3, quantity, 1);
