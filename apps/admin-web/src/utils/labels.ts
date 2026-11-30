import type { OperationType, SellerRole } from '../types/models';

/** Colour per location type, used in charts and tags. Labels are translated (see i18n/shared). */
export const CHANNEL_COLOR: Record<OperationType, string> = { FIXED_POS: '#1F4FD1', MOBILE: '#1FA97A', MARKET_AGENT: '#F29A1F' };
/** Prefix of the generated location code, e.g. FP-001. Mirrors the server. */
export const CODE_PREFIX: Record<OperationType, string> = { FIXED_POS: 'FP', MOBILE: 'MB', MARKET_AGENT: 'MA' };
/** The location type each seller role works. */
export const SELLER_ROLE_CHANNEL: Record<SellerRole, OperationType> = { FIXED_POS_BARISTA: 'FIXED_POS', MOBILE_BARISTA: 'MOBILE', MARKET_AGENT: 'MARKET_AGENT' };
