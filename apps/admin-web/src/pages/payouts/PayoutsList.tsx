import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { payoutsApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { DataTable, ErrorNote, FilterBar, Pager, Panel, SearchInput, SelectFilter, TitleCell, ListState } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { periodLabel } from '../../utils/payouts';
import { dateLocale } from '../../i18n';
import { payoutLabels } from '../../i18n/labels';
import { PayoutStatusPill } from './PayoutPills';

/** Payouts, newest first, filterable by status and method. Pass {@code sellerId} to show one seller's payouts. */
export function PayoutsList({ sellerId }: { sellerId?: string }) {
  const { t } = useTranslation();
  const L = payoutLabels(t);
  const nav = useNavigate();
  const [q, setQ, search] = useDebouncedState('');
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const { data, items, pager, error, loading, reload } = usePagedQuery(
    (page, size) => payoutsApi.list({ sellerId, status, method, q: search, page, size }), [sellerId, status, method, search]);
  return (
    <Panel>
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder={t('payouts.list.searchPayout')} />
        <SelectFilter label={t('payouts.list.status')} value={status} onChange={setStatus} allLabel={t('payouts.list.allStatuses')}
          options={Object.entries(L.status).map(([k, v]) => [k, v[0]] as [string, string])} />
        <SelectFilter label={t('payouts.list.method')} value={method} onChange={setMethod} allLabel={t('payouts.list.allMethods')}
          options={['CASH', 'MTN_MOMO', 'ORANGE_MONEY'].map(m => [m, L.method(m)] as [string, string])} />
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('payouts.list.empty'), text: t('payouts.list.emptyText') }}>
        <DataTable rows={items} rowKey={p => p.id} onRowClick={p => nav(`/payouts/${p.id}`)} columns={[
          { header: t('payouts.list.payout'), cell: p => <TitleCell title={<b>{p.reference}</b>} sub={dateTime(p.requested_at)} /> },
          ...(sellerId ? [] : [{ header: t('payouts.list.seller'), cell: (p: typeof items[number]) => p.seller_name }]),
          { header: t('payouts.list.period'), cell: p => periodLabel(p.period_starts_on, p.period_ends_on, dateLocale()) },
          { header: t('payouts.list.amount'), align: 'right', cell: p => <b>{xaf(p.amount_xaf)}</b> },
          { header: t('payouts.list.method'), cell: p => <TitleCell title={L.method(p.method)} sub={p.destination_phone ?? undefined} /> },
          { header: t('payouts.list.status'), cell: p => <PayoutStatusPill status={p.status} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
