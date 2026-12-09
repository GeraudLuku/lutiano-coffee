import type { TFunction } from 'i18next';
import type { AddonGroup } from '../../types/models';

/** Longest add-on name, matching the API's AddonService.NAME_MAX. */
export const ADDON_NAME_MAX = 40;

/** A group's rule in words, e.g. "Required · Choose 1", "Optional · Up to 3" or "Required · At least 1". */
export function ruleSummary(g: Pick<AddonGroup, 'min_select' | 'max_select'>, t: TFunction): string {
  const required = g.min_select >= 1;
  const status = t(required ? 'products.addonGroups.required' : 'products.addonGroups.optional');
  const max = g.max_select;
  let rule: string;
  if (max === null) rule = required ? t('products.addonGroups.atLeast', { count: g.min_select }) : t('products.addonGroups.noLimit');
  else if (required && g.min_select === max) rule = t('products.addonGroups.chooseExactly', { count: max });
  else if (required) rule = t('products.addonGroups.range', { min: g.min_select, max });
  else if (max === 1) rule = t('products.addonGroups.chooseExactly', { count: 1 });
  else rule = t('products.addonGroups.upTo', { count: max });
  return `${status} · ${rule}`;
}
