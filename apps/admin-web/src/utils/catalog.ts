import i18n from '../i18n';
import { xaf } from './format';
import type { Product } from '../types/models';

/** "From 1,800 XAF" for a parent, otherwise its own price. */
export function priceLabel(p: Product): string {
  if (p.kind === 'PARENT') return p.min_variant_price == null ? i18n.t('products.catalog.noActive') : i18n.t('products.catalog.from', { amount: xaf(p.min_variant_price) });
  return xaf(p.price_xaf);
}

/** "3 variants" for a parent, otherwise the unit, e.g. "cup". */
export function variantsLabel(p: Product): string {
  if (p.kind === 'PARENT') return i18n.t('products.catalog.variants', { count: p.variant_count });
  return p.unit ?? '';
}

/** Units in central stock: the sum over variants for a parent. */
export const centralUnits = (p: Product) => (p.kind === 'PARENT' ? p.variants_central_quantity : p.central_quantity);
