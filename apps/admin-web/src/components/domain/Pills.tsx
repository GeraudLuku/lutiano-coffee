import { useTranslation } from 'react-i18next';
import { Pill } from '../ui';
import { useSharedLabels } from '../../i18n/shared';
import { stockStatus } from '../../utils/stock';
import type { Eligibility, OperationType, Role, SellerRole } from '../../types/models';

export const StatusPill = ({ active }: { active: unknown }) => {
  const { t } = useTranslation();
  return active ? <Pill tone="green">{t('ui.status.active')}</Pill> : <Pill tone="red">{t('ui.status.inactive')}</Pill>;
};

const TYPE_TONE: Record<OperationType, string> = { FIXED_POS: 'blue', MOBILE: 'purple', MARKET_AGENT: 'gold' };
export const TypePill = ({ type }: { type?: OperationType }) => {
  const S = useSharedLabels();
  return type ? <Pill tone={TYPE_TONE[type]}>{S.operationType(type)}</Pill> : null;
};

const ROLE_TONE: Record<Role, string> = { ADMIN: 'navy', INVENTORY_MANAGER: 'purple', SELLER: 'gold' };
/** For sellers, shows the seller role (e.g. "Mobile Barista") when known. */
export const RolePill = ({ role, sellerRole }: { role: Role; sellerRole?: SellerRole | null }) => {
  const S = useSharedLabels();
  return <Pill tone={ROLE_TONE[role]}>{role === 'SELLER' && sellerRole ? S.sellerRole(sellerRole) : S.role(role)}</Pill>;
};

export function EligibilityPill({ eligibility }: { eligibility?: Eligibility | null }) {
  const { t } = useTranslation();
  if (!eligibility) return null;
  if (eligibility.eligible) return <Pill tone="green">{t('ui.eligibility.eligible')}</Pill>;
  if (eligibility.expired.length) return <Pill tone="red">{t('ui.eligibility.expired')}</Pill>;
  if (eligibility.pending.length && !eligibility.missing.length) return <Pill tone="amber">{t('ui.eligibility.awaiting')}</Pill>;
  return <Pill tone="amber">{t('ui.eligibility.missing')}</Pill>;
}

export function StockPill({ quantity, threshold }: { quantity: number; threshold: number }) {
  const { t } = useTranslation();
  const [tone, label] = stockStatus(quantity, threshold, t);
  return <Pill tone={tone}>{label}</Pill>;
}

export function CompletedPill() {
  const { t } = useTranslation();
  return <Pill tone="green">{t('ui.completed')}</Pill>;
}
