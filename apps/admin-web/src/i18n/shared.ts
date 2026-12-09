import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import i18n from './index';
import type {
  CommissionBasis, DocumentType, EarningAdjustmentType, LedgerType, OperationType, Role, RewardType, RuleMethod, SellerRole, SellerTarget,
} from '../types/models';
import { num, xaf } from '../utils/format';

type T = (key: string, options?: Record<string, unknown>) => string;

/** The permissions a role has (see the server checks). Keys name the translated sentences under shared.permissions. */
export const PERMISSION_LIST: [string, Role[]][] = [
  ['viewDashboard', ['ADMIN', 'INVENTORY_MANAGER']],
  ['manageUsers', ['ADMIN']],
  ['manageLocations', ['ADMIN']],
  ['manageProducts', ['ADMIN']],
  ['recordReceipts', ['ADMIN', 'INVENTORY_MANAGER']],
  ['allocateStock', ['ADMIN', 'INVENTORY_MANAGER']],
  ['reviewDiscrepancies', ['ADMIN', 'INVENTORY_MANAGER']],
  ['viewAllSales', ['ADMIN', 'INVENTORY_MANAGER']],
  ['viewAuditLog', ['ADMIN', 'INVENTORY_MANAGER']],
  ['recordCashSales', ['SELLER']],
  ['openCloseShift', ['SELLER']],
  ['viewAssignedStock', ['SELLER']],
  ['showQrCode', ['SELLER']],
  ['viewOwnSales', ['SELLER']],
];

const MODULE_TONE: Record<string, string> = { sale: 'green', product: 'blue', allocation: 'purple', operation: 'gold', staff_user: 'grey', cash_shift: 'amber' };

/** Translated shared labels: roles, location types, seller roles, documents, activity modules and permissions. */
export function sharedLabels(translate: TFunction) {
  const t = translate as unknown as T;
  return {
    role: (code: Role) => t(`role.${code}`),
    roleDescription: (code: Role) => t(`shared.roleDescription.${code}`),
    operationType: (code: OperationType) => t(`shared.operationType.${code}`),
    operationTypeDescription: (code: OperationType) => t(`shared.operationTypeDescription.${code}`),
    sellerRole: (code: SellerRole) => t(`shared.sellerRole.${code}`),
    sellerRoleDescription: (code: SellerRole) => t(`shared.sellerRoleDescription.${code}`),
    documentType: (code: DocumentType) => t(`shared.documentType.${code}`),
    /** [label, pill tone] for an audit entity type; unknown types are shown as they came. */
    module: (entity: string): [string, string] => (MODULE_TONE[entity] ? [t(`shared.module.${entity}`), MODULE_TONE[entity]!] : [entity, 'grey']),
    permissions: PERMISSION_LIST.map(([key, roles]) => [t(`shared.permissions.${key}`), roles] as [string, Role[]]),
  };
}

/** The shared labels for the page that uses them; rebuilt when the language changes. */
export function useSharedLabels() {
  const { t } = useTranslation();
  return useMemo(() => sharedLabels(t), [t]);
}

/** Translated commission, bonus, target and adjustment labels, plus the amount sentences built from them. */
export function earningsLabels(translate: TFunction) {
  const tr = translate as unknown as T;
  const pct = (v: number) => new Intl.NumberFormat(i18n.language === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 }).format(v);
  const ADJ_TONE: Record<EarningAdjustmentType, string> = { REFUND_REVERSAL: 'purple', BONUS_REVERSAL: 'red', RECOVERY: 'amber', MANUAL: 'blue', CAMPAIGN: 'green' };

  /** A commission rate: a percentage of the line value, or an amount per unit. */
  const rateLabel = (basis: CommissionBasis, rate: number) =>
    (basis === 'FIXED_PER_UNIT' ? tr('commissions.labels.perUnit', { amount: xaf(rate) }) : tr('commissions.labels.percent', { value: pct(rate / 100) }));

  return {
    rateLabel,
    adjustmentType: (code: EarningAdjustmentType): [string, string] => [tr(`commissions.labels.adjustmentType.${code}`), ADJ_TONE[code]!],
    periodType: (code: SellerTarget['period_type']) => tr(`commissions.labels.periodType.${code}`),
    targetState: (code: string) => tr(`commissions.labels.targetState.${code}`),
    metricLabel: (code: SellerTarget['metric']) => tr(`commissions.labels.metric.${code}`),
    /** A target goal or achievement: money for a value target, units for a quantity target. */
    targetAmount: (target: Pick<SellerTarget, 'metric'>, v: number) => (target.metric === 'VALUE' ? xaf(v) : tr('commissions.labels.units', { count: Number(v), quantity: num(v) })),
    bonusLabel: (target: Pick<SellerTarget, 'bonus_type' | 'bonus_xaf'>) =>
      (target.bonus_type === 'FIXED' ? xaf(target.bonus_xaf) : tr('commissions.labels.perUnit', { amount: xaf(target.bonus_xaf) })),
    /** One commission cell for several roles: a single rate, a range when roles differ in percentage, or the roles' rates joined. */
    commissionSummary: (rows: { basis?: CommissionBasis; rate?: number }[]): string => {
      const set = rows.filter((r): r is { basis: CommissionBasis; rate: number } => !!r.basis && r.rate != null);
      if (!set.length) return tr('commissions.labels.noRule');
      const labels = [...new Set(set.map(r => rateLabel(r.basis, r.rate)))];
      if (labels.length === 1) return labels[0]!;
      const bases = new Set(set.map(r => r.basis));
      if (bases.size === 1) {
        const rates = set.map(r => r.rate);
        const lo = rateLabel(set[0]!.basis, Math.min(...rates)), hi = rateLabel(set[0]!.basis, Math.max(...rates));
        return tr('commissions.labels.range', { low: set[0]!.basis === 'PERCENT' ? lo.replace('%', '') : lo, high: hi });
      }
      return labels.join(tr('commissions.labels.separator'));
    },
  };
}

export type EarningsLabels = ReturnType<typeof earningsLabels>;

const LEDGER_TONE: Record<LedgerType, string> = { EARNED: 'green', REDEEMED: 'red', REDEMPTION_REVERSED: 'blue', REFUND_REVERSAL: 'purple', EXPIRED: 'grey', ADJUSTED: 'amber' };
const REWARD_TONE: Record<RewardType, string> = { FREE_PRODUCT: 'purple', PRODUCT_EXCHANGE: 'red', MERCHANDISE: 'navy', DISCOUNT_VOUCHER: 'gold' };
const ADJUSTMENT_REASONS = ['GOODWILL', 'CORRECTION', 'DUPLICATE_POINTS', 'PROMOTION', 'FRAUD', 'PROGRAM_REVIEW', 'OTHER'];

/** Translated loyalty labels: ledger and reward types, earning methods, adjustment reasons and point amounts. */
export function loyaltyLabels(translate: TFunction) {
  const tr = translate as unknown as T;
  const pts = (n: number) => tr('loyalty.labels.points', { amount: num(Math.round(n)) });
  return {
    pts,
    signedPts: (n: number) => `${n > 0 ? '+' : ''}${pts(n)}`,
    ledgerType: (code: LedgerType): [string, string] => [tr(`loyalty.labels.ledger.${code}`), LEDGER_TONE[code]],
    rewardType: (code: RewardType): [string, string] => [tr(`loyalty.labels.reward.${code}`), REWARD_TONE[code]],
    /** [name, short description] of an earning method. */
    ruleMethod: (code: RuleMethod): [string, string] => [tr(`loyalty.labels.rule.${code}.name`), tr(`loyalty.labels.rule.${code}.hint`)],
    adjustmentReason: (code: string) => (ADJUSTMENT_REASONS.includes(code) ? tr(`loyalty.labels.reason.${code}`) : code),
    adjustmentReasons: ADJUSTMENT_REASONS,
  };
}

export type LoyaltyLabels = ReturnType<typeof loyaltyLabels>;

/** The loyalty labels for the page that uses them; rebuilt when the language changes. */
export function useLoyaltyLabels(): LoyaltyLabels {
  const { t } = useTranslation();
  return useMemo(() => loyaltyLabels(t), [t]);
}

/** The earnings labels for the page that uses them; rebuilt when the language changes. */
export function useEarningsLabels(): EarningsLabels {
  const { t } = useTranslation();
  return useMemo(() => earningsLabels(t), [t]);
}
