import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable, Pill, type Column } from '../ui';
import { CompletedPill, TypePill } from './Pills';
import { dateTime, xaf } from '../../utils/format';
import { paymentName } from '../../i18n/labels';
import type { SaleSummary } from '../../types/models';

/**
 * Sales list used by the Sales page, location detail and user detail.
 * `full` shows every column; `bySeller` hides the seller (user page); `byLocation` hides the location (location page).
 */
export function SalesTable({ rows, variant = 'full', empty }: {
  rows: SaleSummary[]; variant?: 'full' | 'bySeller' | 'byLocation'; empty?: string;
}) {
  const nav = useNavigate();
  const { t } = useTranslation();
  if (!rows.length) return <p className="muted pad">{empty ?? t('sales.table.empty')}</p>;
  const columns: (Column<SaleSummary> | false)[] = [
    { header: t('sales.table.reference'), cell: s => <b>{s.reference}</b> },
    { header: t('sales.table.dateTime'), cell: s => dateTime(s.created_at) },
    variant !== 'byLocation' && { header: t('sales.table.location'), cell: s => <>{s.operation_name}{variant === 'full' && <div><TypePill type={s.operation_type} /></div>}</> },
    variant !== 'bySeller' && { header: t('sales.table.seller'), cell: s => s.seller_name },
    variant === 'full' && { header: t('sales.table.items'), align: 'right', cell: s => t('sales.table.itemCount', { count: Number(s.item_count) }) },
    { header: t('sales.table.amount'), align: 'right', cell: s => <b>{xaf(s.total_xaf)}</b> },
    { header: t('sales.table.payment'), cell: s => paymentName(t, s.payment_method ?? 'CASH') },
    variant === 'full' && { header: t('sales.table.status'), cell: s => <SaleStatus sale={s} /> },
  ];
  return <DataTable rows={rows} columns={columns.filter((c): c is Column<SaleSummary> => !!c)} rowKey={s => s.id} onRowClick={s => nav(`/sales/${s.id}`)} />;
}

/** Completed, with refund markers: fully/partly refunded, or a refund waiting for approval or payment. */
function SaleStatus({ sale: s }: { sale: SaleSummary }) {
  const { t } = useTranslation();
  const refunded = Number(s.refunded_xaf ?? 0);
  return (
    <div className="pill-stack">
      {refunded >= Number(s.total_xaf) && refunded > 0 ? <Pill tone="purple">{t('sales.table.refunded')}</Pill> : <CompletedPill />}
      {refunded > 0 && refunded < Number(s.total_xaf) && <Pill tone="purple">{t('sales.table.partlyRefunded')}</Pill>}
      {Number(s.open_refunds ?? 0) > 0 && <Pill tone="amber">{t('sales.table.refundPending')}</Pill>}
    </div>
  );
}
