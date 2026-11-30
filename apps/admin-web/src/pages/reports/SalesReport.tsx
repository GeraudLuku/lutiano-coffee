import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Receipt, TrendingUp, Wallet, BarChart3 } from 'lucide-react';
import { operationsApi, reportsApi, staffApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { useAction } from '../../hooks/useAction';
import { DataTable, ErrorNote, FilterBar, Loading, Panel, SelectFilter, StatCard, StatRow, Tabs } from '../../components/ui';
import { SalesChart } from '../../components/charts/SalesChart';
import { deltaPct, num, xaf } from '../../utils/format';
import { saveFile, toCsv } from '../../utils/files';
import { useSharedLabels } from '../../i18n/shared';
import type { OperationType } from '../../types/models';
import type { ReportRange } from './ReportPeriod';
import { OPERATION_TYPES as CHANNELS } from '../../utils/codes';

const GROUPS = ['operation', 'product', 'seller', 'channel', 'day'] as const;
type Group = (typeof GROUPS)[number];

/** Sales reports (design 13.2): sales grouped by operation, product, seller, channel or day, with share and growth. */
export function SalesReport({ range }: { range: ReportRange }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const s = 'reports.sales';
  const [group, setGroup] = useState<Group>('operation');
  const [operationId, setOperationId] = useState('');
  const [channel, setChannel] = useState('');
  const [sellerId, setSellerId] = useState('');
  const ops = useLoad(() => operationsApi.all(), []);
  const sellers = useLoad(async () => (await staffApi.all()).filter(x => x.role === 'SELLER'), []);
  const { data, error, loading, reload } = useLoad(() => reportsApi.sales({ ...range, groupBy: group, operationId, channel, sellerId }), [range.from, range.to, group, operationId, channel, sellerId]);
  const exporting = useAction();
  const label = (l: string) => (group === 'channel' && CHANNELS.includes(l as OperationType) ? S.operationType(l as OperationType) : l);
  const dim = t(`${s}.dim.${group}`);
  return (
    <>
      <Tabs value={group} onChange={setGroup} tabs={GROUPS.map(k => [k, t(`${s}.groups.${k}`)] as [Group, string])} />
      <FilterBar>
        <SelectFilter label={t(`${s}.operation`)} value={operationId} onChange={setOperationId} allLabel={t(`${s}.allOperations`)} options={(ops.data ?? []).map(o => [o.id, o.name] as [string, string])} />
        <SelectFilter label={t(`${s}.channel`)} value={channel} onChange={setChannel} allLabel={t(`${s}.allChannels`)} options={CHANNELS.map(c => [c, S.operationType(c)] as [string, string])} />
        <SelectFilter label={t(`${s}.seller`)} value={sellerId} onChange={setSellerId} allLabel={t(`${s}.allSellers`)} options={(sellers.data ?? []).map(x => [x.id, x.full_name] as [string, string])} />
        <button className="btn" disabled={!data?.rows.length || exporting.busy} onClick={() => exporting.run(async () => saveFile(toCsv(data!.rows.map(r => ({ ...r, label: label(r.label) })),
          [['label', dim], ['units', t(`${s}.csvUnits`)], ['transactions', t(`${s}.csvTransactions`)], ['revenue_xaf', t(`${s}.csvRevenue`)], ['share_pct', t(`${s}.csvShare`)]]), `lutiano-sales-by-${group}.csv`))}>
          <Download size={16} />{t(`${s}.export`)}
        </button>
      </FilterBar>
      <ErrorNote error={error || exporting.error} retry={reload} />
      {loading && !data ? <Loading /> : data && (
        <>
          <StatRow>
            <StatCard tone="green" icon={<Wallet size={20} />} value={xaf(data.totals.revenue_xaf)} label={t(`${s}.totalSales`)} />
            <StatCard tone="purple" icon={<Receipt size={20} />} value={num(data.totals.transactions)} label={t(`${s}.transactionsCard`)} />
            <StatCard tone="amber" icon={<Wallet size={20} />} value={xaf(data.avg_order_xaf)} label={t(`${s}.avgOrder`)} />
            <StatCard tone="blue" icon={<TrendingUp size={20} />} value={`${deltaPct(data.totals.revenue_xaf, data.previous.revenue_xaf)?.toFixed(1) ?? '—'}%`} label={t(`${s}.salesGrowth`)} />
          </StatRow>
          <div className="grid-2">
            <Panel title={t(`${s}.panel`, { group: t(`${s}.groups.${group}`) })}>
              <DataTable rows={data.rows} rowKey={r => r.label} columns={[
                { header: dim, cell: r => label(r.label) },
                { header: t(`${s}.units`), align: 'right', cell: r => num(r.units) },
                { header: t(`${s}.transactions`), align: 'right', cell: r => num(r.transactions) },
                { header: t(`${s}.salesXaf`), align: 'right', cell: r => <b>{xaf(r.revenue_xaf)}</b> },
                { header: t(`${s}.share`), align: 'right', cell: r => `${r.share_pct}%` },
              ]} />
            </Panel>
            <Panel title={t(`${s}.trend`)} icon={<BarChart3 size={19} />}>
              {data.totals.transactions === 0 ? <p className="muted pad">{t(`${s}.noSales`)}</p> : <SalesChart data={data.byDay.map(d => ({ date: d.date, sales: d.transactions, revenueXaf: d.revenue_xaf }))} />}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
