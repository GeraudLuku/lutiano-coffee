import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable, LabelPill, TitleCell } from '../../components/ui';
import { useLoyaltyLabels } from '../../i18n/shared';
import { dateTime } from '../../utils/format';
import type { LedgerType, LoyaltyLedgerEntry } from '../../types/models';
import { LEDGER_TYPES } from '../../utils/codes';

const SOURCE_LINK: Record<string, (id: string) => string> = { SALE: id => `/sales/${id}`, REFUND: id => `/sales/refunds/${id}` };

/** Points ledger rows; `withCustomer` adds the member column (programme-wide views). */
export function LedgerTable({ rows, withCustomer }: { rows: LoyaltyLedgerEntry[]; withCustomer?: boolean }) {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const ledgerMap = Object.fromEntries(LEDGER_TYPES.map(k => [k, L.ledgerType(k)])) as Record<LedgerType, [string, string]>;
  return (
    <DataTable rows={rows} rowKey={e => e.id} columns={[
      { header: t('loyalty.table.colDateTime'), cell: e => dateTime(e.created_at) },
      ...(withCustomer ? [{ header: t('loyalty.table.colMember'), cell: (e: LoyaltyLedgerEntry) => <Link className="link" to={`/loyalty/members/${e.customer_id}`}>{e.customer_name}</Link> }] : []),
      { header: t('loyalty.table.colType'), cell: e => <LabelPill map={ledgerMap} value={e.entry_type} /> },
      { header: t('loyalty.table.colDescription'), cell: e => <TitleCell title={e.description ?? '—'} sub={e.actor_name ?? undefined} /> },
      { header: t('loyalty.table.colReference'), cell: e => (e.reference && e.source_type && e.source_id && SOURCE_LINK[e.source_type]
        ? <Link className="link" to={SOURCE_LINK[e.source_type](e.source_id)}>{e.reference}</Link> : e.reference ?? '—') },
      { header: t('loyalty.table.colPoints'), align: 'right', cell: e => <b className={e.points < 0 ? 'warn' : 'ok'}>{L.signedPts(e.points)}</b> },
      { header: t('loyalty.table.colBalance'), align: 'right', cell: e => L.pts(e.balance_after) },
    ]} />
  );
}
