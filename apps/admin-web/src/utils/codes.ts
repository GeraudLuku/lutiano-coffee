import type { DocumentType, LedgerType, OperationCategory, OperationType, RewardType, Role, SellerRole } from '../types/models';

/** The codes the API uses, in display order. One list per enum; labels come from i18n. */
export const ROLES: readonly Role[] = ['ADMIN', 'INVENTORY_MANAGER', 'SELLER'];
export const SELLER_ROLES: readonly SellerRole[] = ['FIXED_POS_BARISTA', 'MOBILE_BARISTA', 'MARKET_AGENT'];
export const OPERATION_TYPES: readonly OperationType[] = ['FIXED_POS', 'MOBILE', 'MARKET_AGENT'];
export const OPERATION_CATEGORIES: readonly OperationCategory[] = ['CAFE', 'RESTAURANT', 'OTHER'];
export const DOCUMENT_TYPES: readonly DocumentType[] = ['NATIONAL_ID', 'CONTRACT', 'HEALTH_CERTIFICATE', 'OTHER'];
export const REWARD_TYPES: readonly RewardType[] = ['FREE_PRODUCT', 'PRODUCT_EXCHANGE', 'MERCHANDISE', 'DISCOUNT_VOUCHER'];
export const LEDGER_TYPES: readonly LedgerType[] = ['EARNED', 'REDEEMED', 'REDEMPTION_REVERSED', 'REFUND_REVERSAL', 'EXPIRED', 'ADJUSTED'];
