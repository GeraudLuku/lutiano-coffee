import { ArrowDownRight, ArrowUpRight, BadgePercent, BarChart3, PieChart, Receipt, Users, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { reportsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Loading, Panel, StatCard, StatRow } from '../../components/ui';
import { SalesChart } from '../../components/charts/SalesChart';
import { Donut } from '../../components/charts/Donut';
import { deltaPct, num, xaf } from '../../utils/format';
import { CHANNEL_COLOR } from '../../utils/labels';
import { useSharedLabels } from '../../i18n/shared';
import type { ReportRange } from './ReportPeriod';
import { OPERATION_TYPES as CHANNELS } from '../../utils/codes';

/** Reports overview (design 13.1): headline figures, sales performance, channel mix and key insights. */
export function OverviewReport({ range }: { range: ReportRange }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const { data, error, loading, reload } = useLoad(() => reportsApi.overview(range), [range.from, range.to]);
  if (loading && !data) return <Loading />;
  if (!data) return <ErrorNote error={error} retry={reload} />;
  const c = data.current, p = data.previous;
  const Growth = ({ now, before }: { now: number; before: number }) => {
    const d = deltaPct(now, before);
    return d === null
      ? <span className="muted">{t('reports.growth.none')}</span>
      : <span className={d >= 0 ? 'up' : 'down'}>{d >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{t('reports.growth.vsPrevious', { value: Math.abs(d).toFixed(1) })}</span>;
  };
  const o = 'reports.overview';
  return (
    <>
      <StatRow>
        <StatCard tone="green" icon={<Wallet size={20} />} value={xaf(c.revenue_xaf)} label={t(`${o}.totalSales`)} />
        <StatCard tone="purple" icon={<Receipt size={20} />} value={num(c.transactions)} label={t(`${o}.totalTransactions`)} />
        <StatCard tone="amber" icon={<Users size={20} />} value={num(c.sellers)} label={t(`${o}.activeSellers`)} />
        <StatCard tone="blue" icon={<BadgePercent size={20} />} value={`${data.avg_commission_pct}%`} label={t(`${o}.avgCommission`)} />
      </StatRow>
      <div className="grid-2">
        <Panel title={t(`${o}.performance`)} icon={<BarChart3 size={19} />}>
          {c.transactions === 0 ? <p className="muted pad">{t(`${o}.noSales`)}</p> : <SalesChart data={data.byDay.map(d => ({ date: d.date, sales: d.transactions, revenueXaf: d.revenue_xaf }))} />}
        </Panel>
        <Panel title={t(`${o}.byChannel`)} icon={<PieChart size={19} />}>
          <Donut centre={num(c.transactions)} label={t(`${o}.salesLegend`)} segments={CHANNELS.map(ch => ({ label: S.operationType(ch), color: CHANNEL_COLOR[ch], value: Number(data.byChannel.find(x => x.label === ch)?.transactions ?? 0) }))} />
        </Panel>
      </div>
      <Panel title={t(`${o}.insights`)}>
        <ul className="insights">
          <li><b>{deltaPct(c.revenue_xaf, p.revenue_xaf)?.toFixed(1) ?? '—'}%</b><span>{t(`${o}.salesGrowth`)}</span><Growth now={c.revenue_xaf} before={p.revenue_xaf} /></li>
          <li><b>{deltaPct(c.transactions, p.transactions)?.toFixed(1) ?? '—'}%</b><span>{t(`${o}.transactionsGrowth`)}</span><Growth now={c.transactions} before={p.transactions} /></li>
          <li><b>{data.topProduct?.label ?? '—'}</b><span>{t(`${o}.topProduct`)}</span>{data.topProduct && <small>{t(`${o}.unitsSold`, { count: Number(data.topProduct.units) })}</small>}</li>
          <li><b>{xaf(data.refunded_xaf)}</b><span>{t(`${o}.refunded`)}</span><small>{t(`${o}.ofSales`, { value: c.revenue_xaf ? ((data.refunded_xaf / c.revenue_xaf) * 100).toFixed(1) : '0.0' })}</small></li>
        </ul>
      </Panel>
    </>
  );
}
