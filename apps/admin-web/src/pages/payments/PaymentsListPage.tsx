import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Banknote, CheckCircle2, Download, Smartphone, Wallet } from 'lucide-react';
import { operationsApi, paymentsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { useAction } from '../../hooks/useAction';
import { fetchAll } from '../../api/pages';
import { DataTable, ErrorNote, FilterBar, PageHeader, Pager, Panel, SearchInput, StatCard, StatRow, TitleCell, ListState } from '../../components/ui';
import { dateTime, doualaDate, num, xaf } from '../../utils/format';
import { saveFile, toCsv } from '../../utils/files';
import { MethodPill, PaymentStatusPill } from './PaymentBadges';
import { useQueryParams } from '../../hooks/useUrlParams';

const STATUSES = ['PENDING', 'CONFIRMED', 'FAILED', 'CANCELLED'] as const;

/** A07 payment list: every payment recorded against a sale, separate from the sale itself. */
export function PaymentsListPage() {
  const { t } = useTranslation();
  const p = 'payments.list';
  const nav = useNavigate();
  const [params, setParam] = useQueryParams();
  const from = params.get('from') ?? doualaDate(-29), to = params.get('to') ?? doualaDate();
  const method = params.get('method') ?? '', status = params.get('status') ?? '', operationId = params.get('operation') ?? '';
  const methods = useLoad(() => paymentsApi.methods(), []);
  const ops = useLoad(() => operationsApi.all(), []);
  const [q, setQ, search] = useDebouncedState('');
  const filters = { from, to, method, status, operationId, q: search };
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery((page, size) => paymentsApi.list({ ...filters, page, size }),
    [from, to, method, status, operationId, search]);
  const exporting = useAction();
  const total = data?.total ?? 0;

  const exportCsv = () => exporting.run(async () => saveFile(toCsv((await fetchAll((page, size) => paymentsApi.list({ ...filters, page, size }))).map(x => ({ ...x, created_at: dateTime(x.created_at), status: t(`payments.status.${x.status}`) })),
    [['reference', t(`${p}.csvReference`)], ['created_at', t(`${p}.csvCreated`)], ['sale_reference', t(`${p}.csvSale`)], ['operation_name', t(`${p}.csvLocation`)], ['seller_name', t(`${p}.csvSeller`)],
      ['method_label', t(`${p}.csvMethod`)], ['amount_xaf', t(`${p}.csvAmount`)], ['status', t(`${p}.csvStatus`)], ['provider_reference', t(`${p}.csvProvider`)]]), `lutiano-payments-${from}-to-${to}.csv`));

  return (
    <>
      <PageHeader title={t(`${p}.title`)} subtitle={t(`${p}.subtitle`)}
        crumbs={[[t(`${p}.crumb`)]]} actions={<button className="btn" onClick={exportCsv} disabled={!total || exporting.busy}><Download size={16} />{exporting.busy ? t(`${p}.exporting`) : t(`${p}.exportCsv`)}</button>} />
      <FilterBar labelled>
        <label><span>{t('dashboard.period.from')}</span><input className="input" type="date" value={from} max={to} onChange={e => setParam('from', e.target.value)} /></label>
        <label><span>{t('dashboard.period.to')}</span><input className="input" type="date" value={to} min={from} onChange={e => setParam('to', e.target.value)} /></label>
        <label><span>{t(`${p}.method`)}</span>
          <select className="input" value={method} onChange={e => setParam('method', e.target.value)}>
            <option value="">{t(`${p}.allMethods`)}</option>
            {(methods.data ?? []).map(m => <option key={m.code} value={m.code}>{m.label}{m.available ? '' : t(`${p}.notAvailableYet`)}</option>)}
          </select>
        </label>
        <label><span>{t(`${p}.status`)}</span>
          <select className="input" value={status} onChange={e => setParam('status', e.target.value)}>
            <option value="">{t(`${p}.allStatuses`)}</option>{STATUSES.map(k => <option key={k} value={k}>{t(`payments.status.${k}`)}</option>)}
          </select>
        </label>
        <label><span>{t(`${p}.location`)}</span>
          <select className="input" value={operationId} onChange={e => setParam('operation', e.target.value)}>
            <option value="">{t(`${p}.allLocations`)}</option>{(ops.data ?? []).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label><span>{t(`${p}.search`)}</span><SearchInput value={q} onChange={setQ} placeholder={t(`${p}.searchPlaceholder`)} /></label>
      </FilterBar>
      <ErrorNote error={error || exporting.error} retry={reload} />
      <StatRow>
        <StatCard tone="green" icon={<CheckCircle2 size={20} />} value={xaf(summary?.confirmed_xaf ?? 0)} label={t(`${p}.confirmed`, { count: num(summary?.confirmed_count ?? 0) })} />
        <StatCard tone="blue" icon={<Banknote size={20} />} value={xaf(summary?.cash_xaf ?? 0)} label={t(`${p}.cash`)} />
        <StatCard tone="amber" icon={<Smartphone size={20} />} value={xaf(summary?.mobile_money_xaf ?? 0)} label={t(`${p}.momoSoon`)} />
        <StatCard tone="purple" icon={<Wallet size={20} />} value={num(summary?.pending_count ?? 0)} label={t(`${p}.pending`)} />
      </StatRow>
      <Panel>
        <ListState loading={loading} data={data} items={items} empty={{ title: t(`${p}.emptyTitle`) }}>
          <DataTable rows={items} rowKey={x => x.id} onRowClick={x => nav(`/payments/${x.id}`)} columns={[
            { header: t(`${p}.colPayment`), cell: x => <TitleCell title={x.reference} sub={dateTime(x.created_at)} /> },
            { header: t(`${p}.colSale`), cell: x => <Link className="link" to={`/sales/${x.sale_id}`} onClick={e => e.stopPropagation()}>{x.sale_reference}</Link> },
            { header: t(`${p}.colLocSeller`), cell: x => <TitleCell title={x.operation_name} sub={x.seller_name} /> },
            { header: t(`${p}.colMethod`), cell: x => <MethodPill code={x.method} label={x.method_label} /> },
            { header: t(`${p}.colAmount`), align: 'right', cell: x => <b>{xaf(x.amount_xaf)}</b> },
            { header: t(`${p}.colStatus`), cell: x => <PaymentStatusPill status={x.status} /> },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
    </>
  );
}
