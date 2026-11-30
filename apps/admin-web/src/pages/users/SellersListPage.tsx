import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, BadgeCheck, Plus, ShoppingCart, Timer, Users } from 'lucide-react';
import { staffApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { Avatar, DataTable, ErrorNote, FilterBar, Kpi, KpiRow, PageHeader, Pager, Panel, Pill, SearchInput, SelectFilter, TitleCell, ListState } from '../../components/ui';
import { EligibilityPill, RolePill, StatusPill } from '../../components/domain';
import { useSharedLabels } from '../../i18n/shared';
import { ago, num, xaf } from '../../utils/format';
import { SELLER_ROLES as SELLER_ROLE_CODES } from '../../utils/codes';

/** A04 seller list: role and channel, locations, eligibility, recent performance and open shifts. */
export function SellersListPage() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const nav = useNavigate();
  const [q, setQ, search] = useDebouncedState('');
  const [role, setRole] = useState('');
  const [eligible, setEligible] = useState('');
  const [status, setStatus] = useState('');
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery(
    (page, size) => staffApi.sellers({ q: search, sellerRole: role, eligible, active: status, page, size }), [search, role, eligible, status]);

  return (
    <>
      <PageHeader title={t('users.sellers.title')} subtitle={t('users.sellers.subtitle')}
        crumbs={[[t('users.list.crumb'), '/users'], [t('users.sellers.crumbSellers')]]}
        actions={<button className="btn gold" onClick={() => nav('/users/new?role=SELLER')}><Plus size={18} />{t('users.sellers.addSeller')}</button>} />
      <ErrorNote error={error} retry={reload} />
      <KpiRow>
        <Kpi tone="navy" icon={<Users />} value={num(summary?.active ?? 0)} label={t('users.sellers.kpiActive')} />
        <Kpi tone="green" icon={<BadgeCheck />} value={num(summary?.eligible ?? 0)} label={t('users.sellers.kpiEligible')} />
        <Kpi tone="gold" icon={<AlertTriangle />} value={num(summary?.attention ?? 0)} label={t('users.sellers.kpiAttention')} />
        <Kpi tone="purple" icon={<Timer />} value={num(summary?.open_shifts ?? 0)} label={t('users.sellers.kpiShifts')} />
      </KpiRow>
      <Panel>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={t('users.sellers.searchPlaceholder')} />
          <SelectFilter label={t('users.sellers.roleFilter')} value={role} onChange={setRole} allLabel={t('users.sellers.allRoles')}
            options={SELLER_ROLE_CODES.map(r => [r, S.sellerRole(r)] as [string, string])} />
          <SelectFilter label={t('users.sellers.eligibilityFilter')} value={eligible} onChange={setEligible} allLabel={t('users.sellers.anyEligibility')}
            options={[['true', t('users.sellers.eligibleOption')], ['false', t('users.sellers.notEligibleOption')]]} />
          <SelectFilter label={t('users.sellers.statusFilter')} value={status} onChange={setStatus} allLabel={t('users.sellers.allStatus')}
            options={[['true', t('users.sellers.active')], ['false', t('users.sellers.inactive')]]} />
        </FilterBar>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('users.sellers.emptyTitle'), text: t('users.sellers.emptyText') }}>
          <DataTable rows={items} rowKey={s => s.id} onRowClick={s => nav(`/users/${s.id}`)} columns={[
            { header: t('users.sellers.colSeller'), cell: s => <TitleCell lead={<Avatar name={s.full_name} url={s.image_url} />} title={s.full_name} sub={[s.phone, s.area].filter(Boolean).join(' · ') || s.email} /> },
            { header: t('users.sellers.colRole'), cell: s => <RolePill role={s.role} sellerRole={s.seller_role} /> },
            { header: t('users.sellers.colLocations'), cell: s => (
              <TitleCell title={s.operation_names ?? <span className="muted">{t('users.sellers.unassigned')}</span>}
                sub={s.mismatched_operations ? <span className="warn">{t('users.sellers.notMatching', { count: s.mismatched_operations })}</span> : undefined} />) },
            { header: t('users.sellers.colEligibility'), cell: s => <EligibilityPill eligibility={s.eligibility} /> },
            { header: t('users.sellers.col30'), align: 'right', cell: s => <TitleCell title={xaf(s.revenue_30d)} sub={t('users.sellers.salesCount', { count: Number(s.sales_30d) })} /> },
            { header: t('users.sellers.colLastSale'), cell: s => (s.last_sale_at ? ago(s.last_sale_at) : t('users.sellers.never')) },
            { header: t('users.sellers.colShift'), cell: s => (s.open_shift ? <Pill tone="green"><ShoppingCart size={12} />{t('users.sellers.open')}</Pill> : '—') },
            { header: t('users.sellers.colStatus'), cell: s => <StatusPill active={s.active} /> },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
    </>
  );
}
