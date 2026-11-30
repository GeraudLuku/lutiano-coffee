import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BadgePercent, Download, Package, Plus, Receipt, Star, Wallet, X } from 'lucide-react';
import { operationsApi, salesApi, staffApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { useAction } from '../../hooks/useAction';
import { fetchAll } from '../../api/pages';
import { ErrorNote, FilterBar, PageHeader, Pager, Panel, SearchInput, StatCard, StatRow, ListState } from '../../components/ui';
import { SalesTable } from '../../components/domain';
import { dateTime, doualaDate, num, xaf } from '../../utils/format';
import { saveFile, toCsv } from '../../utils/files';
import { channelName, paymentName } from '../../i18n/labels';
import { useQueryParams } from '../../hooks/useUrlParams';

const CHANNEL_CODES = ['FIXED_POS', 'MOBILE', 'MARKET_AGENT'];
const PAYMENT_CODES = ['CASH', 'MTN_MOMO', 'ORANGE_MONEY'];

export function SalesListPage() {
  const { t } = useTranslation();
  const [params, setParam] = useQueryParams();
  const from = params.get('from') ?? doualaDate(-29);
  const to = params.get('to') ?? doualaDate();
  const operationId = params.get('operation') ?? '';
  const sellerId = params.get('seller') ?? '';
  const channel = params.get('channel') ?? '';
  const paymentMethod = params.get('payment') ?? '';
  const { can } = useAuth();

  const ops = useLoad(() => operationsApi.all(), []);
  const sellers = useLoad(() => (can('ADMIN') ? staffApi.all() : Promise.resolve([])), []);
  const [q, setQ, search] = useDebouncedState('');
  const filters = { from, to, operationId, sellerId, channel, paymentMethod, q: search };
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery((page, size) => salesApi.list({ ...filters, page, size }),
    [from, to, operationId, sellerId, channel, paymentMethod, search]);
  const exporting = useAction();
  const sellerName = sellers.data?.find(s => s.id === sellerId)?.full_name ?? items.find(s => s.seller_id === sellerId)?.seller_name ?? t('sales.list.selectedSeller');
  const chips: [string, string][] = [
    ...(sellerId ? [['seller', t('sales.list.sellerChip', { name: sellerName })] as [string, string]] : []),
    ...(channel ? [['channel', t('sales.list.channelChip', { name: channelName(t, channel) })] as [string, string]] : []),
    ...(paymentMethod ? [['payment', t('sales.list.paymentChip', { name: paymentName(t, paymentMethod) })] as [string, string]] : []),
  ];
  const count = Number(summary?.sales ?? 0), revenue = Number(summary?.revenue_xaf ?? 0), units = Number(summary?.units ?? 0);
  const admin = can('ADMIN');

  const exportCsv = () => exporting.run(async () => saveFile(toCsv(
    (await fetchAll((page, size) => salesApi.list({ ...filters, page, size }))).map(r => ({ ...r, created_at: dateTime(r.created_at), channel: channelName(t, r.operation_type) })),
    [['reference', t('sales.list.csvReference')], ['created_at', t('sales.list.csvDate')], ['operation_name', t('sales.list.csvLocation')], ['channel', t('sales.list.csvChannel')],
      ['seller_name', t('sales.list.csvSeller')], ['item_count', t('sales.list.csvItems')], ['total_xaf', t('sales.list.csvAmount')], ['payment_method', t('sales.list.csvPayment')]],
  ), `lutiano-sales-${from}-to-${to}.csv`));

  return (
    <>
      <PageHeader title={t('sales.list.title')} subtitle={t('sales.list.subtitle')} crumbs={[[t('nav.sales')], [t('nav.transactions')]]}
        actions={<>
          <button className="btn" onClick={exportCsv} disabled={!count || exporting.busy}><Download size={16} />{exporting.busy ? t('sales.list.exporting') : t('sales.list.exportCsv')}</button>
          {admin && <Link className="btn gold" to="/sales/record"><Plus size={16} />{t('sales.list.recordSale')}</Link>}
        </>} />
      <FilterBar labelled>
        <label><span>{t('sales.list.from')}</span><input className="input" type="date" value={from} max={to} onChange={e => setParam('from', e.target.value)} /></label>
        <label><span>{t('sales.list.to')}</span><input className="input" type="date" value={to} min={from} onChange={e => setParam('to', e.target.value)} /></label>
        <label><span>{t('sales.list.location')}</span>
          <select className="input" value={operationId} onChange={e => setParam('operation', e.target.value)}>
            <option value="">{t('sales.list.allLocations')}</option>{(ops.data ?? []).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label><span>{t('sales.list.channel')}</span>
          <select className="input" value={channel} onChange={e => setParam('channel', e.target.value)}>
            <option value="">{t('sales.list.allChannels')}</option>{CHANNEL_CODES.map(k => <option key={k} value={k}>{channelName(t, k)}</option>)}
          </select>
        </label>
        <label><span>{t('sales.list.payment')}</span>
          <select className="input" value={paymentMethod} onChange={e => setParam('payment', e.target.value)}>
            <option value="">{t('sales.list.allMethods')}</option>{PAYMENT_CODES.map(k => <option key={k} value={k}>{paymentName(t, k)}</option>)}
          </select>
        </label>
        <label><span>{t('sales.list.search')}</span><SearchInput value={q} onChange={setQ} placeholder={t('sales.list.searchPlaceholder')} /></label>
      </FilterBar>
      {chips.length > 0 && (
        <div className="filter-chips" aria-label={t('sales.list.activeFilters')}>
          {chips.map(([k, label]) => <button key={k} onClick={() => setParam(k, '')} aria-label={t('sales.list.removeFilter', { label })}>{label}<X size={13} /></button>)}
        </div>
      )}
      <ErrorNote error={error || exporting.error} retry={reload} />
      <StatRow five>
        <StatCard tone="green" icon={<Receipt size={20} />} value={num(count)} label={t('sales.list.totalSales')} />
        <StatCard tone="purple" icon={<Wallet size={20} />} value={xaf(revenue)} label={t('sales.list.totalRevenue')} />
        <StatCard tone="blue" icon={<Package size={20} />} value={num(units)} label={t('sales.list.itemsSold')} />
        {admin && <StatCard tone="amber" icon={<Star size={20} />} value={num(Number(summary?.points_issued ?? 0))} label={t('sales.list.pointsIssued')} />}
        {admin && <StatCard tone="green" icon={<BadgePercent size={20} />} value={xaf(Number(summary?.commission_xaf ?? 0))} label={t('sales.list.commission')} />}
      </StatRow>
      <Panel>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('sales.list.emptyTitle'), text: t('sales.list.emptyText') }}><SalesTable rows={items} /></ListState>
        <Pager {...pager} />
      </Panel>
    </>
  );
}
