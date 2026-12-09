import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable, LabelPill, TitleCell } from '../../components/ui';
import { dateTime, signedXaf, xaf } from '../../utils/format';
import { cashLabels } from '../../i18n/labels';
import type { CashOutflow, CashRemittance, CashShift } from '../../types/models';

export function ShiftsTable({ rows }: { rows: CashShift[] }) {
  const nav = useNavigate();
  const { t } = useTranslation();
  const L = cashLabels(t);
  return (
    <DataTable rows={rows} rowKey={s => s.id} onRowClick={s => nav(`/sales/shifts/${s.id}`)} columns={[
      { header: t('cash.table.seller'), cell: s => <TitleCell title={s.seller_name} sub={t('cash.table.openedAt', { date: dateTime(s.opened_at) })} /> },
      { header: t('cash.table.closed'), cell: s => (s.closed_at ? dateTime(s.closed_at) : <LabelPill map={{ OPEN: [L.open, 'green'] }} value="OPEN" />) },
      { header: t('cash.table.float'), align: 'right', cell: s => xaf(s.opening_float) },
      { header: t('cash.table.cashSales'), align: 'right', cell: s => <TitleCell title={xaf(s.cash_sales_xaf ?? 0)} sub={t('cash.table.salesCount', { count: Number(s.sale_count) })} /> },
      { header: t('cash.table.out'), align: 'right', cell: s => {
        const out = Number(s.refunds_paid_xaf ?? 0) + Number(s.outflows_xaf ?? 0) + Number(s.remitted_xaf ?? 0);
        return out ? <TitleCell title={xaf(out)} sub={t('cash.table.outSub')} /> : '—';
      } },
      { header: t('cash.table.expected'), align: 'right', cell: s => <b>{xaf(s.expected_cash)}</b> },
      { header: t('cash.table.counted'), align: 'right', cell: s => (s.counted_cash == null ? '—' : xaf(s.counted_cash)) },
      { header: t('cash.table.variance'), align: 'right', cell: s => (s.counted_cash == null ? '—'
        : <span className={Number(s.variance) ? 'warn' : ''}>{signedXaf(Number(s.counted_cash) - Number(s.expected_cash))}</span>) },
      { header: t('cash.table.review'), cell: s => (s.review_status ? <LabelPill map={L.review} value={s.review_status} /> : '—') },
    ]} />
  );
}

export function OutflowsTable({ rows, actions }: { rows: CashOutflow[]; actions?: (o: CashOutflow) => React.ReactNode }) {
  const { t } = useTranslation();
  const L = cashLabels(t);
  return (
    <DataTable rows={rows} rowKey={o => o.id} columns={[
      { header: t('cash.table.outflow'), cell: o => <TitleCell title={o.reference} sub={dateTime(o.requested_at)} /> },
      { header: t('cash.table.seller'), cell: o => <Link className="link" to={`/sales/shifts/${o.shift_id}`}>{o.seller_name}</Link> },
      { header: t('cash.table.purpose'), cell: o => <TitleCell title={L.outflowCategory(o.category)} sub={o.description} /> },
      { header: t('cash.table.amount'), align: 'right', cell: o => <b>{xaf(o.amount_xaf)}</b> },
      { header: t('cash.table.status'), cell: o => <TitleCell title={<LabelPill map={L.outflowStatus} value={o.status} />}
          sub={o.decided_at ? `${o.decided_by_name ?? ''} ${dateTime(o.decided_at)}${o.decision_note ? ` · ${o.decision_note}` : ''}` : undefined} /> },
      ...(actions ? [{ header: '', cell: actions }] : []),
    ]} />
  );
}

export function RemittancesTable({ rows, actions }: { rows: CashRemittance[]; actions?: (r: CashRemittance) => React.ReactNode }) {
  const { t } = useTranslation();
  const L = cashLabels(t);
  return (
    <DataTable rows={rows} rowKey={r => r.id} columns={[
      { header: t('cash.table.remittance'), cell: r => <TitleCell title={r.reference} sub={dateTime(r.recorded_at)} /> },
      { header: t('cash.table.seller'), cell: r => <Link className="link" to={`/sales/shifts/${r.shift_id}`}>{r.seller_name}</Link> },
      { header: t('cash.table.to'), cell: r => <TitleCell title={L.remittanceMethod(r.method)} sub={r.method === 'HANDOVER' ? r.recipient_name : t('cash.table.slip', { reference: r.bank_reference })} /> },
      { header: t('cash.table.sent'), align: 'right', cell: r => <b>{xaf(r.amount_xaf)}</b> },
      { header: t('cash.table.received'), align: 'right', cell: r => (r.received_xaf == null ? '—'
        : <span className={Number(r.received_xaf) !== Number(r.amount_xaf) ? 'warn' : ''}>{xaf(r.received_xaf)}</span>) },
      { header: t('cash.table.status'), cell: r => <TitleCell title={<LabelPill map={L.remittanceStatus} value={r.status} />}
          sub={r.acknowledged_at ? `${r.acknowledged_by_name ?? ''} ${dateTime(r.acknowledged_at)}${r.acknowledgement_note ? ` · ${r.acknowledgement_note}` : ''}` : undefined} /> },
      ...(actions ? [{ header: '', cell: actions }] : []),
    ]} />
  );
}

