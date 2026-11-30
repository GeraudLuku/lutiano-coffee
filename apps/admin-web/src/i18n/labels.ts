import type { TFunction } from 'i18next';
import type { CashEntryType, OutflowStatus, RemittanceStatus, ShiftReviewStatus } from '../types/models';

/**
 * Translated names for the codes the API sends. A code we do not know is shown as it came, so nothing disappears.
 * The shared English maps in utils/ are still used by pages that are not translated yet.
 */
const CHANNELS = ['FIXED_POS', 'MOBILE', 'MARKET_AGENT'];
const PAYMENTS = ['CASH', 'MTN_MOMO', 'ORANGE_MONEY'];

export function channelName(t: TFunction, type: string | null | undefined): string {
  if (!type) return '';
  return CHANNELS.includes(type) ? t(`sales.channel.${type}`) : type;
}

export function paymentName(t: TFunction, method: string): string {
  return PAYMENTS.includes(method) ? t(`sales.payment.${method}`) : method;
}

/** Translated cash labels: review status, ledger entry types, outflows and remittances. */
export function cashLabels(translate: TFunction) {
  // Keys here are built from the status codes, which i18next's typed keys cannot check.
  const t = translate as unknown as (key: string) => string;
  const pill = <K extends string>(group: string, codes: readonly K[], tone: Record<K, string>): Record<K, [string, string]> =>
    Object.fromEntries(codes.map(c => [c, [t(`cash.labels.${group}.${c}`), tone[c]]])) as Record<K, [string, string]>;
  return {
    open: t('cash.labels.open'),
    review: pill<ShiftReviewStatus>('review', ['NOT_REQUIRED', 'PENDING_REVIEW', 'RECOUNT_REQUESTED', 'RESOLVED'],
      { NOT_REQUIRED: 'green', PENDING_REVIEW: 'amber', RECOUNT_REQUESTED: 'blue', RESOLVED: 'green' }),
    entry: pill<CashEntryType>('entry', ['OPENING_FLOAT', 'CASH_SALE', 'REFUND_PAID', 'OUTFLOW', 'REMITTANCE'],
      { OPENING_FLOAT: 'grey', CASH_SALE: 'green', REFUND_PAID: 'purple', OUTFLOW: 'amber', REMITTANCE: 'blue' }),
    outflowStatus: pill<OutflowStatus>('outflowStatus', ['REQUESTED', 'APPROVED', 'REJECTED', 'CANCELLED'],
      { REQUESTED: 'amber', APPROVED: 'green', REJECTED: 'red', CANCELLED: 'grey' }),
    remittanceStatus: pill<RemittanceStatus>('remittanceStatus', ['OUTSTANDING', 'ACKNOWLEDGED', 'DISPUTED'],
      { OUTSTANDING: 'amber', ACKNOWLEDGED: 'green', DISPUTED: 'red' }),
    outflowCategory: (code: string) => (['SUPPLIES', 'TRANSPORT', 'MAINTENANCE', 'CLEANING', 'OTHER'].includes(code) ? t(`cash.labels.outflowCategory.${code}`) : code),
    remittanceMethod: (code: string) => (['HANDOVER', 'BANK_DEPOSIT'].includes(code) ? t(`cash.labels.remittanceMethod.${code}`) : code),
  };
}

/** Translated refund labels: status, reason, ledger event and fund source. */
export function refundLabels(translate: TFunction) {
  const t = translate as unknown as (key: string) => string;
  const known = (code: string, codes: string[], key: string) => (codes.includes(code) ? t(key) : code);
  const pill = (group: string, codes: string[], tone: Record<string, string>) =>
    Object.fromEntries(codes.map(c => [c, [t(`refunds.${group}.${c}`), tone[c] ?? '']]));
  return {
    status: pill('statusLabel', ['REQUESTED', 'APPROVED', 'PAID', 'REJECTED', 'CANCELLED'],
      { REQUESTED: 'amber', APPROVED: 'blue', PAID: 'green', REJECTED: 'red', CANCELLED: 'grey' }) as Record<string, [string, string]>,
    reason: (code: string) => known(code, ['DAMAGED_PRODUCT', 'WRONG_ITEM', 'PRODUCT_DEFECT', 'CUSTOMER_REQUEST', 'SERVICE_ISSUE', 'PRICING_ERROR', 'OTHER'], `refunds.reasonLabel.${code}`),
    event: (code: string) => known(code, ['REQUESTED', 'APPROVED', 'REJECTED', 'CANCELLED', 'PAID', 'RECIPIENT_ACKNOWLEDGED', 'EVIDENCE_ADDED', 'STOCK_RETURN_REQUESTED'], `refunds.eventLabel.${code}`),
    fund: (code: string) => known(code, ['SHIFT', 'ADVANCE'], `refunds.fundLabel.${code}`),
  };
}

/** Translated payout labels: status, method, destination status and ledger event. */
export function payoutLabels(translate: TFunction) {
  const t = translate as unknown as (key: string) => string;
  const map = (group: string, codes: string[], tone: Record<string, string>) =>
    Object.fromEntries(codes.map(c => [c, [t(`payouts.labels.${group}.${c}`), tone[c] ?? '']])) as Record<string, [string, string]>;
  return {
    status: map('status', ['PENDING_APPROVAL', 'APPROVED', 'PAID', 'REJECTED', 'CANCELLED', 'REVERSAL_PENDING', 'REVERSED'],
      { PENDING_APPROVAL: 'amber', APPROVED: 'blue', PAID: 'green', REJECTED: 'red', CANCELLED: 'grey', REVERSAL_PENDING: 'purple', REVERSED: 'grey' }),
    destination: map('destination', ['PENDING', 'VERIFIED', 'REJECTED', 'REPLACED'], { PENDING: 'amber', VERIFIED: 'green', REJECTED: 'red', REPLACED: 'grey' }),
    method: (code: string) => (['CASH', 'MTN_MOMO', 'ORANGE_MONEY'].includes(code) ? t(`payouts.labels.method.${code}`) : code),
    event: (code: string) => (['RECORDED', 'APPROVED', 'REJECTED', 'CANCELLED', 'PAID', 'EVIDENCE_ADDED', 'REVERSAL_REQUESTED', 'REVERSED', 'REVERSAL_REJECTED'].includes(code)
      ? t(`payouts.labels.event.${code}`) : code),
  };
}

/** Fixed direction per adjustment reason: -1 remove only, 1 add only, 0 either (mirrors the server). */
export const ADJUSTMENT_FIXED: Record<string, -1 | 0 | 1> = {
  DAMAGED: -1, EXPIRED: -1, MISSING: -1, FOUND: 1, COUNT_CORRECTION: 0, RETURN_TO_CENTRAL: -1, CUSTOMER_RETURN: 1, OTHER: 0,
};

/** Translated inventory labels: transfer, adjustment and stock count status, ledger movement types, reasons and receipt sources. */
export function inventoryLabels(translate: TFunction) {
  const t = translate as unknown as (key: string) => string;
  const map = (group: string, codes: string[], tone: Record<string, string>) =>
    Object.fromEntries(codes.map(c => [c, [t(`inventory.labels.${group}.${c}`), tone[c] ?? 'grey']])) as Record<string, [string, string]>;
  return {
    transferStatus: map('transfer', ['PENDING_APPROVAL', 'APPROVED', 'IN_TRANSIT', 'RECEIVED', 'REJECTED', 'CANCELLED'],
      { PENDING_APPROVAL: 'amber', APPROVED: 'purple', IN_TRANSIT: 'blue', RECEIVED: 'green', REJECTED: 'red', CANCELLED: 'grey' }),
    adjustmentStatus: map('adjustment', ['PENDING_APPROVAL', 'APPLIED', 'REJECTED', 'CANCELLED'],
      { PENDING_APPROVAL: 'amber', APPLIED: 'green', REJECTED: 'red', CANCELLED: 'grey' }),
    stocktakeStatus: map('stocktake', ['COUNTING', 'SUBMITTED', 'APPROVED', 'CANCELLED'], { COUNTING: 'blue', SUBMITTED: 'amber', APPROVED: 'green', CANCELLED: 'grey' }),
    movementType: map('movement', ['OPENING_BALANCE', 'RECEIPT', 'ALLOCATION_OUT', 'ALLOCATION_RELEASED', 'TRANSFER_IN', 'SALE', 'ADJUSTMENT', 'STOCKTAKE', 'RETURN_OUT', 'RETURN_IN', 'REWARD_OUT', 'REWARD_RETURN'],
      { OPENING_BALANCE: 'grey', RECEIPT: 'green', ALLOCATION_OUT: 'purple', ALLOCATION_RELEASED: 'grey', TRANSFER_IN: 'blue', SALE: 'gold', ADJUSTMENT: 'amber',
        STOCKTAKE: 'amber', RETURN_OUT: 'purple', RETURN_IN: 'green', REWARD_OUT: 'purple', REWARD_RETURN: 'grey' }),
    adjustmentReason: (code: string) => t(`inventory.labels.reason.${code}`),
    receiptSource: (code: string) => t(`inventory.labels.receipt.${code}`),
  };
}
