import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Shield, ShoppingCart, UserCheck, Users } from 'lucide-react';
import { staffApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { Avatar, DataTable, ErrorNote, FilterBar, Kpi, KpiRow, PageHeader, Pager, Panel, SearchInput, SelectFilter, TitleCell, ListState } from '../../components/ui';
import { RolePill, StatusPill } from '../../components/domain';
import { useSharedLabels } from '../../i18n/shared';
import { ago, num } from '../../utils/format';
import type { Role } from '../../types/models';
import { ROLES as ROLE_CODES } from '../../utils/codes';

export function UsersListPage() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const nav = useNavigate();
  const [q, setQ, search] = useDebouncedState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery(
    (page, size) => staffApi.list({ q: search, role, active: status, page, size }), [search, role, status]);
  const count = (r: Role) => summary?.[r] ?? 0;

  return (
    <>
      <PageHeader title={t('users.list.title')} subtitle={t('users.list.subtitle')} crumbs={[[t('users.list.crumb')]]}
        actions={<button className="btn gold" onClick={() => nav('/users/new')}><Plus size={18} />{t('users.list.addUser')}</button>} />
      <ErrorNote error={error} retry={reload} />
      <KpiRow>
        <Kpi tone="navy" icon={<Users />} value={num(summary?.total ?? 0)} label={t('users.list.kpiTotal')} />
        <Kpi tone="teal" icon={<Shield />} value={num(count('ADMIN'))} label={t('users.list.kpiAdmins')} />
        <Kpi tone="blue" icon={<UserCheck />} value={num(count('INVENTORY_MANAGER'))} label={t('users.list.kpiManagers')} />
        <Kpi tone="purple" icon={<ShoppingCart />} value={num(count('SELLER'))} label={t('users.list.kpiSellers')} />
      </KpiRow>
      <Panel>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={t('users.list.searchPlaceholder')} />
          <SelectFilter label={t('users.list.roleFilter')} value={role} onChange={setRole} allLabel={t('users.list.allRoles')} options={ROLE_CODES.map(r => [r, S.role(r)] as [string, string])} />
          <SelectFilter label={t('users.list.statusFilter')} value={status} onChange={setStatus} allLabel={t('users.list.allStatus')}
            options={[['true', t('users.list.active')], ['false', t('users.list.inactive')]]} />
        </FilterBar>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('users.list.emptyTitle'), text: t('users.list.emptyText') }}>
          <DataTable rows={items} rowKey={u => u.id} onRowClick={u => nav(`/users/${u.id}`)} columns={[
            { header: t('users.list.colUser'), cell: u => <TitleCell lead={<Avatar name={u.full_name} url={u.image_url} />} title={u.full_name} sub={u.email} /> },
            { header: t('users.list.colRole'), cell: u => <RolePill role={u.role} sellerRole={u.seller_role} /> },
            { header: t('users.list.colPhone'), cell: u => u.phone ?? '—' },
            { header: t('users.list.colLocations'), align: 'right', cell: u => (u.role === 'SELLER' ? num(u.operation_count) : '—') },
            { header: t('users.list.colStatus'), cell: u => <StatusPill active={u.active} /> },
            { header: t('users.list.colLastLogin'), cell: u => (u.last_login_at ? ago(u.last_login_at) : t('users.list.never')) },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
    </>
  );
}
