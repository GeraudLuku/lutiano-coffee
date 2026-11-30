import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HandCoins } from 'lucide-react';
import { payoutsApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { Avatar, DataTable, ErrorNote, FilterBar, Pager, Panel, SearchInput, Switch, TitleCell, ListState } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { sharedLabels } from '../../i18n/shared';
import { RecordPayoutModal } from './RecordPayoutModal';

/** Every seller with finalised earnings: what is owed, what was paid and what is left, with a shortcut to record a payout. */
export function BalancesTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const [q, setQ, search] = useDebouncedState('');
  const [owedOnly, setOwedOnly] = useState(true);
  const [paying, setPaying] = useState<string | null>(null);
  const { data, items, error, loading, pager, reload } = usePagedQuery((page, size) => payoutsApi.balances({ q: search, owedOnly, page, size }), [search, owedOnly]);
  return (
    <Panel>
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder={t('payouts.balances.searchSeller')} />
        <Switch checked={owedOnly} onChange={setOwedOnly} label={t('payouts.balances.onlyBalance')} />
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{
        title: owedOnly ? t('payouts.balances.emptyOutstanding') : t('payouts.balances.emptyNone'), text: t('payouts.balances.emptyText') }}>
        <DataTable rows={items} rowKey={b => b.seller_id} columns={[
          { header: t('payouts.balances.seller'), cell: b => <TitleCell lead={<Avatar name={b.full_name} url={b.image_url} />}
            title={<Link className="link" to={`/users/${b.seller_id}?tab=earnings`}>{b.full_name}</Link>}
            sub={b.seller_role ? sharedLabels(t).sellerRole(b.seller_role) : undefined} /> },
          { header: t('payouts.balances.earned'), align: 'right', cell: b => xaf(b.owed_xaf) },
          { header: t('payouts.balances.paid'), align: 'right', cell: b => xaf(b.paid_xaf) },
          { header: t('payouts.balances.inProgress'), align: 'right', cell: b => b.pending_xaf ? xaf(b.pending_xaf) : <span className="muted">—</span> },
          { header: t('payouts.balances.outstanding'), align: 'right', cell: b => <b className={b.outstanding_xaf > 0 ? '' : 'muted'}>{xaf(b.outstanding_xaf)}</b> },
          { header: t('payouts.balances.lastPaid'), cell: b => (b.last_paid_at ? dateTime(b.last_paid_at) : <span className="muted">{t('payouts.balances.never')}</span>) },
          { header: '', align: 'right', cell: b => (
            <button className="btn sm" disabled={b.outstanding_xaf <= 0} onClick={() => setPaying(b.seller_id)}><HandCoins size={14} />{t('payouts.balances.recordPayout')}</button>) },
        ]} />
      </ListState>
      <Pager {...pager} />
      {paying && <RecordPayoutModal sellerId={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload(); onChanged(); }} />}
    </Panel>
  );
}
