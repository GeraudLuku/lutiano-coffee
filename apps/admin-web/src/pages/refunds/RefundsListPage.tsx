import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, Download, Layers, Plus, RotateCcw, XCircle } from 'lucide-react';
import { operationsApi, refundsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { useAction } from '../../hooks/useAction';
import { fetchAll } from '../../api/pages';
import { DataTable, ErrorNote, FilterBar, PageHeader, Pager, Panel, SearchInput, StatCard, StatRow, TitleCell, ListState } from '../../components/ui';
import { dateTime, doualaDate, num, xaf } from '../../utils/format';
import { saveFile, toCsv } from '../../utils/files';
import { refundLabels } from '../../i18n/labels';
import type { RefundStatus } from '../../types/models';
import { CreateRefundModal } from './CreateRefundModal';
import { RefundStatusPill } from './RefundStatusPill';
import { useQueryParams } from '../../hooks/useUrlParams';

/** A08 Refund Management (design 5.4): request queue and history. */
export function RefundsListPage() {
  const { t } = useTranslation();
  const L = refundLabels(t);
  const nav = useNavigate();
  const [params, setParam] = useQueryParams();
  const from = params.get('from') ?? doualaDate(-29), to = params.get('to') ?? doualaDate();
  const status = params.get('status') ?? '', operationId = params.get('operation') ?? '';
  const ops = useLoad(() => operationsApi.all(), []);
  const [q, setQ, search] = useDebouncedState('');
  const [creating, setCreating] = useState(false);
  const filters = { from, to, status, operationId, q: search };
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery((page, size) => refundsApi.list({ ...filters, page, size }),
    [from, to, status, operationId, search]);
  const exporting = useAction();
  const total = data?.total ?? 0;

  const exportCsv = () => exporting.run(async () => saveFile(toCsv((await fetchAll((page, size) => refundsApi.list({ ...filters, page, size }))).map(r => ({
    ...r, requested_at: dateTime(r.requested_at), status: L.status[r.status][0], reason: L.reason(r.reason),
  })),
    [['reference', t('refunds.list.csvRefund')], ['requested_at', t('refunds.list.csvRequested')], ['sale_reference', t('refunds.list.csvSale')],
      ['operation_name', t('refunds.list.csvLocation')], ['customer_name', t('refunds.list.csvCustomer')], ['amount_xaf', t('refunds.list.csvAmount')],
      ['refund_type', t('refunds.list.csvType')], ['reason', t('refunds.list.csvReason')], ['status', t('refunds.list.csvStatus')]]),
  `lutiano-refunds-${from}-to-${to}.csv`));

  return (
    <>
      <PageHeader title={t('refunds.list.title')} subtitle={t('refunds.list.subtitle')}
        crumbs={[[t('sales.list.title'), '/sales'], [t('refunds.list.title')]]}
        actions={<>
          <button className="btn" onClick={exportCsv} disabled={!total || exporting.busy}><Download size={16} />{exporting.busy ? t('refunds.list.exporting') : t('refunds.list.exportCsv')}</button>
          <button className="btn gold" onClick={() => setCreating(true)}><Plus size={16} />{t('refunds.list.create')}</button>
        </>} />
      <StatRow five>
        <StatCard tone="amber" icon={<RotateCcw size={20} />} value={num(summary?.refunds ?? 0)} label={t('refunds.list.totalRefunds')} />
        <StatCard tone="purple" icon={<Layers size={20} />} value={xaf(summary?.refunded_xaf ?? 0)} label={t('refunds.list.totalRefunded')} />
        <StatCard tone="green" icon={<CheckCircle2 size={20} />} value={num(summary?.paid ?? 0)} label={t('refunds.list.completed')} />
        <StatCard tone="blue" icon={<Clock size={20} />} value={num(summary?.pending ?? 0)} label={t('refunds.list.pending')} />
        <StatCard tone="red" icon={<XCircle size={20} />} value={num(summary?.rejected ?? 0)} label={t('refunds.list.rejected')} />
      </StatRow>
      <FilterBar labelled>
        <label><span>{t('sales.list.from')}</span><input className="input" type="date" value={from} max={to} onChange={e => setParam('from', e.target.value)} /></label>
        <label><span>{t('sales.list.to')}</span><input className="input" type="date" value={to} min={from} onChange={e => setParam('to', e.target.value)} /></label>
        <label><span>{t('sales.list.location')}</span>
          <select className="input" value={operationId} onChange={e => setParam('operation', e.target.value)}>
            <option value="">{t('sales.list.allLocations')}</option>{(ops.data ?? []).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
        <label><span>{t('refunds.list.refundStatus')}</span>
          <select className="input" value={status} onChange={e => setParam('status', e.target.value)}>
            <option value="">{t('refunds.list.allStatuses')}</option>{(['REQUESTED', 'APPROVED', 'PAID', 'REJECTED', 'CANCELLED'] as RefundStatus[]).map(s => <option key={s} value={s}>{L.status[s][0]}</option>)}
          </select>
        </label>
        <label><span>{t('sales.list.search')}</span><SearchInput value={q} onChange={setQ} placeholder={t('refunds.list.searchPlaceholder')} /></label>
      </FilterBar>
      <ErrorNote error={error || exporting.error} retry={reload} />
      <Panel>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('refunds.list.empty') }}>
          <DataTable rows={items} rowKey={r => r.id} onRowClick={r => nav(`/sales/refunds/${r.id}`)} columns={[
            { header: t('refunds.list.refundRef'), cell: r => <b>{r.reference}</b> },
            { header: t('refunds.list.originalSale'), cell: r => <Link className="link" to={`/sales/${r.sale_id}`} onClick={e => e.stopPropagation()}>{r.sale_reference}</Link> },
            { header: t('refunds.list.customer'), cell: r => <TitleCell title={r.customer_name ?? t('refunds.list.anonymous')} sub={r.customer_phone ?? r.operation_name} /> },
            { header: t('refunds.list.amount'), align: 'right', cell: r => <TitleCell title={xaf(r.amount_xaf)} sub={r.refund_type === 'FULL' ? t('refunds.list.full') : t('refunds.list.partial')} /> },
            { header: t('refunds.list.reason'), cell: r => L.reason(r.reason) },
            { header: t('refunds.list.status'), cell: r => <RefundStatusPill status={r.status} /> },
            { header: t('refunds.list.date'), cell: r => dateTime(r.requested_at) },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {creating && <CreateRefundModal onClose={() => setCreating(false)} onDone={r => nav(`/sales/refunds/${r.id}`)} />}
    </>
  );
}
