import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable, TitleCell } from '../../components/ui';
import { useSharedLabels } from '../../i18n/shared';
import { date, signedXaf, xaf } from '../../utils/format';
import type { SellerStatement } from '../../types/models';

/** Seller statements: by seller within a period, or by period for one seller (`byPeriod`). */
export function StatementsTable({ rows, byPeriod }: { rows: SellerStatement[]; byPeriod?: boolean }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  return (
    <DataTable rows={rows} rowKey={r => `${r.period_id}-${r.seller_id}`} columns={[
      byPeriod
        ? { header: t('commissions.statements.colPeriod'), cell: r => <Link className="link" to={`/commissions/periods/${r.period_id}`}>{date(r.starts_on!)} – {date(r.ends_on!)}</Link> }
        : { header: t('commissions.statements.colSeller'), cell: r => <TitleCell title={<Link className="link" to={`/users/${r.seller_id}?tab=earnings`}>{r.seller_name}</Link>}
            sub={r.seller_role ? S.sellerRole(r.seller_role) : undefined} /> },
      { header: t('commissions.statements.colSales'), align: 'right', cell: r => <TitleCell title={xaf(r.sales_xaf)} sub={t('commissions.statements.salesCount', { count: Number(r.sales_count) })} /> },
      { header: t('commissions.statements.colCommission'), align: 'right', cell: r => xaf(r.commission_xaf) },
      { header: t('commissions.statements.colBonuses'), align: 'right', cell: r => xaf(r.bonus_xaf) },
      { header: t('commissions.statements.colAdjustments'), align: 'right', cell: r => <span className={r.adjustments_xaf < 0 ? 'warn' : ''}>{signedXaf(Number(r.adjustments_xaf))}</span> },
      { header: t('commissions.statements.colTotal'), align: 'right', cell: r => <b className={r.total_xaf < 0 ? 'warn' : ''}>{xaf(r.total_xaf)}</b> },
      { header: t('commissions.statements.colPayable'), align: 'right', cell: r => <TitleCell title={xaf(r.payable_xaf)} sub={r.carried_xaf < 0 ? t('commissions.statements.carried', { amount: xaf(r.carried_xaf) }) : undefined} /> },
    ]} />
  );
}
