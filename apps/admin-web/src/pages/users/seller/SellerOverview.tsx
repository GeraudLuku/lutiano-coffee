import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BarChart3, FileCheck2, Package, ShoppingCart, Timer, Wallet } from 'lucide-react';
import { DataTable, Kpi, KpiRow, Note, Panel, Pill } from '../../../components/ui';
import { EligibilityPill, TypePill } from '../../../components/domain';
import { useSharedLabels } from '../../../i18n/shared';
import { ago, dateTime, num, xaf } from '../../../utils/format';
import type { StaffDetail } from '../../../types/models';

/** Performance summary (last 30 days), sales by location, the current cash shift and eligibility. */
export function SellerPerformance({ user, onOpenDocuments }: { user: StaffDetail; onOpenDocuments: () => void }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const p = user.performance;
  const avg = p.sales ? Math.round(Number(p.revenue_xaf) / Number(p.sales)) : 0;
  const e = user.eligibility;
  const typeOf = S.documentType;
  return (
    <>
      <Panel title={<>{t('users.performance.title')} <small>{t('users.performance.last30')}</small></>} icon={<BarChart3 size={19} />} className="span-3"
        action={<Link className="link" to={`/sales?seller=${user.id}`}>{t('users.performance.allSales')}</Link>}>
        <KpiRow>
          <Kpi tone="navy" icon={<ShoppingCart />} value={num(p.sales)} label={t('users.performance.kpiSales')} />
          <Kpi tone="gold" icon={<Wallet />} value={xaf(p.revenue_xaf)} label={t('users.performance.kpiRevenue')} />
          <Kpi tone="blue" icon={<Package />} value={num(p.items)} label={t('users.performance.kpiItems')} />
          <Kpi tone="purple" icon={<Wallet />} value={xaf(avg)} label={t('users.performance.kpiAverage')} />
        </KpiRow>
        {(user.performanceByOperation ?? []).length > 0 && (
          <DataTable rows={user.performanceByOperation!} rowKey={r => r.operation_id} columns={[
            { header: t('users.performance.colLocation'), cell: r => <><Link className="link" to={`/locations/${r.operation_id}`}>{r.operation_name}</Link> <TypePill type={r.operation_type} /></> },
            { header: t('users.performance.colSales'), align: 'right', cell: r => num(r.sales) },
            { header: t('users.performance.colRevenue'), align: 'right', cell: r => xaf(r.revenue_xaf) },
          ]} />
        )}
        <p className="muted small">{t('users.performance.lastSale', { when: p.last_sale_at ? t('users.performance.lastSaleAgo', { date: dateTime(p.last_sale_at), ago: ago(p.last_sale_at) }) : t('users.performance.never') })}</p>
      </Panel>
      <Panel title={t('users.performance.cashShift')} icon={<Timer size={19} />}>
        {user.openShift ? (
          <>
            <p><Pill tone="green">{t('users.performance.open')}</Pill> {t('users.performance.since', { date: dateTime(user.openShift.opened_at) })}</p>
            <p className="muted">{t('users.performance.floatExpected', { float: xaf(user.openShift.opening_float), expected: xaf(user.openShift.expected_cash) })}</p>
            <Link className="link" to="/sales/shifts">{t('users.performance.cashShifts')}</Link>
          </>
        ) : <p className="muted">{t('users.performance.noShift')}</p>}
      </Panel>
      <Panel title={t('users.performance.eligibility')} icon={<FileCheck2 size={19} />} action={<button className="link" onClick={onOpenDocuments}>{t('users.performance.documents')}</button>}>
        <p><EligibilityPill eligibility={e} /></p>
        {e && !e.eligible && (
          <ul className="plain-list">
            {e.missing.map(x => <li key={x}>{t('users.performance.missing', { type: typeOf(x) })}</li>)}
            {e.pending.map(x => <li key={x}>{t('users.performance.pending', { type: typeOf(x) })}</li>)}
            {e.expired.map(x => <li key={x}>{t('users.performance.expired', { type: typeOf(x) })}</li>)}
          </ul>
        )}
        {e && <p className="muted small">{t('users.performance.required', { list: e.required.map(x => typeOf(x)).join(', ') || t('users.performance.none') })}</p>}
        {!user.eligibilityEnforced && e && !e.eligible && <Note>{t('users.performance.reviewOnly')}</Note>}
      </Panel>
    </>
  );
}
