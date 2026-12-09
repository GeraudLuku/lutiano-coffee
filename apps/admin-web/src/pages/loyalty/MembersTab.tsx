import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { customersApi, loyaltyApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { DataTable, ErrorNote, FilterBar, LabelPill, Pager, Panel, SearchInput, TitleCell, ListState } from '../../components/ui';
import { date, num, xaf } from '../../utils/format';
import { useLoyaltyLabels } from '../../i18n/shared';
import { CustomerFormModal } from './CustomerFormModal';
import { TierBadge } from './TierBadge';

export function MembersTab() {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tier = params.get('tier') ?? '';
  const tiers = useLoad(() => loyaltyApi.tiersAll(), []);
  const [q, setQ, search] = useDebouncedState('');
  const [adding, setAdding] = useState(false);
  const { data, items, error, loading, reload, pager } = usePagedQuery((page, size) => customersApi.list({ q: search, tier, page, size }), [tier, search]);
  const setTier = (v: string) => { const p = new URLSearchParams(params); if (v) p.set('tier', v); else p.delete('tier'); setParams(p, { replace: true }); };
  const statusMap: Record<'ACTIVE' | 'SUSPENDED', [string, string]> = { ACTIVE: [t('loyalty.members.active'), 'green'], SUSPENDED: [t('loyalty.members.suspended'), 'red'] };

  return (
    <Panel title={t('loyalty.members.title', { count: Number(data?.total ?? 0) })} action={<button className="btn gold sm" onClick={() => setAdding(true)}><Plus size={15} />{t('loyalty.members.add')}</button>}>
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder={t('loyalty.members.searchPlaceholder')} />
        <select className="input" value={tier} onChange={e => setTier(e.target.value)} aria-label={t('loyalty.members.tierAria')}>
          <option value="">{t('loyalty.members.allTiers')}</option>{(tiers.data ?? []).map(x => <option key={x.code} value={x.code}>{x.name}</option>)}
        </select>
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('loyalty.members.emptyTitle') }}>
        <DataTable rows={items} rowKey={c => c.id} onRowClick={c => nav(`/loyalty/members/${c.id}`)} columns={[
          { header: t('loyalty.members.colMember'), cell: c => <TitleCell title={c.full_name} sub={`${c.code} · ${c.phone}`} /> },
          { header: t('loyalty.members.colTier'), cell: c => <TierBadge name={c.tier_name} color={c.tier_color} /> },
          { header: t('loyalty.members.colPoints'), align: 'right', cell: c => <b>{L.pts(c.points_balance)}</b> },
          { header: t('loyalty.members.colPurchases'), align: 'right', cell: c => num(c.purchases) },
          { header: t('loyalty.members.colLifetime'), align: 'right', cell: c => xaf(c.lifetime_spend_xaf) },
          { header: t('loyalty.members.colLastPurchase'), cell: c => (c.last_purchase_at ? date(c.last_purchase_at) : '—') },
          { header: t('loyalty.members.colStatus'), cell: c => <LabelPill map={statusMap} value={c.status as 'ACTIVE' | 'SUSPENDED'} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
      {adding && <CustomerFormModal onClose={() => setAdding(false)} onDone={c => nav(`/loyalty/members/${c.id}`)} />}
    </Panel>
  );
}
