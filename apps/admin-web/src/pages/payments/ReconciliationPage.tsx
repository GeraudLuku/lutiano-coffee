import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Banknote, CheckCircle2, Receipt, Scale, Smartphone } from 'lucide-react';
import { paymentsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { DataTable, Empty, ErrorNote, FilterBar, Loading, Note, PageHeader, Panel, Pill, StatCard, StatRow, TitleCell } from '../../components/ui';
import { date, dateTime, doualaDate, xaf } from '../../utils/format';
import { useQueryParams } from '../../hooks/useUrlParams';

/** A07 reconciliation: each day's sales against confirmed payments, plus sales whose payments don't add up. */
export function ReconciliationPage() {
  const { t } = useTranslation();
  const r = 'payments.reconciliation';
  const [params, setParam] = useQueryParams();
  const from = params.get('from') ?? doualaDate(-6), to = params.get('to') ?? doualaDate();
  const { data: rec, error, loading, reload } = useLoad(() => paymentsApi.reconciliation(from, to), [from, to]);

  return (
    <>
      <PageHeader title={t(`${r}.title`)} subtitle={t(`${r}.subtitle`)} crumbs={[[t('payments.list.crumb'), '/payments'], [t(`${r}.crumb`)]]} />
      <FilterBar labelled>
        <label><span>{t('dashboard.period.from')}</span><input className="input" type="date" value={from} max={to} onChange={e => setParam('from', e.target.value)} /></label>
        <label><span>{t('dashboard.period.to')}</span><input className="input" type="date" value={to} min={from} onChange={e => setParam('to', e.target.value)} /></label>
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      {loading && !rec ? <Loading /> : rec && (
        <>
          {rec.balanced
            ? <Note tone="ok" icon={<CheckCircle2 size={16} />}>{t(`${r}.balanced`)}</Note>
            : <Note tone="warn" icon={<AlertTriangle size={16} />}>{t(`${r}.attention`, { count: rec.exceptions.length })}</Note>}
          <StatRow>
            <StatCard tone="blue" icon={<Receipt size={20} />} value={xaf(rec.salesXaf)} label={t(`${r}.sales`)} />
            <StatCard tone="green" icon={<Scale size={20} />} value={xaf(rec.paymentsXaf)} label={t(`${r}.confirmedPayments`)} />
            <StatCard tone="purple" icon={<Banknote size={20} />} value={xaf(rec.cashXaf)} label={t(`${r}.cash`)} />
            <StatCard tone="amber" icon={<Smartphone size={20} />} value={xaf(rec.mobileMoneyXaf)} label={t(`${r}.momoSoon`)} />
          </StatRow>
          <Panel title={t(`${r}.daily`)}>
            {rec.days.length === 0 ? <Empty title={t(`${r}.emptyTitle`)} /> : (
              <DataTable rows={rec.days} rowKey={d => d.day} columns={[
                { header: t(`${r}.colDay`), cell: d => <b>{date(d.day)}</b> },
                { header: t(`${r}.colSales`), align: 'right', cell: d => <TitleCell title={xaf(d.sales_xaf)} sub={t(`${r}.salesCount`, { count: Number(d.sales) })} /> },
                { header: t(`${r}.colPayments`), align: 'right', cell: d => <TitleCell title={xaf(d.payments_xaf)} sub={t(`${r}.confirmedCount`, { count: Number(d.payments) })} /> },
                { header: t(`${r}.colCash`), align: 'right', cell: d => xaf(d.cash_xaf) },
                { header: t(`${r}.colMomo`), align: 'right', cell: d => <span className="muted">{xaf(d.mobile_money_xaf)}</span> },
                { header: t(`${r}.colDifference`), align: 'right', cell: d => d.difference_xaf === 0 ? <Pill tone="green">{t(`${r}.balancedPill`)}</Pill> : <Pill tone="red">{xaf(d.difference_xaf)}</Pill> },
              ]} />
            )}
          </Panel>
          {rec.exceptions.length > 0 && (
            <Panel title={t(`${r}.exceptions`)} icon={<AlertTriangle size={19} />}>
              <DataTable rows={rec.exceptions} rowKey={x => x.sale_id} columns={[
                { header: t(`${r}.colSale`), cell: x => <TitleCell title={<Link className="link" to={`/sales/${x.sale_id}`}>{x.sale_reference}</Link>} sub={dateTime(x.created_at)} /> },
                { header: t(`${r}.colLocSeller`), cell: x => <TitleCell title={x.operation_name} sub={x.seller_name} /> },
                { header: t(`${r}.colSaleTotal`), align: 'right', cell: x => xaf(x.total_xaf) },
                { header: t(`${r}.colConfirmed`), align: 'right', cell: x => <TitleCell title={xaf(x.paid_xaf)} sub={x.payment_methods ?? t(`${r}.noConfirmed`)} /> },
                { header: t(`${r}.colGap`), align: 'right', cell: x => <Pill tone="red">{xaf(x.total_xaf - x.paid_xaf)}</Pill> },
              ]} />
            </Panel>
          )}
        </>
      )}
    </>
  );
}
