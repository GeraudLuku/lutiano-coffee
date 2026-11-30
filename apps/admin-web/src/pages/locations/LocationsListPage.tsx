import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bike, MapPin, Plus, Store, Users } from 'lucide-react';
import { operationsApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useLoad } from '../../hooks/useLoad';
import { fetchAll } from '../../api/pages';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { DataTable, ErrorNote, FilterBar, Kpi, KpiRow, PageHeader, Pager, Panel, SearchInput, SelectFilter, TitleCell, ListState } from '../../components/ui';
import { StatusPill, TypePill } from '../../components/domain';
import { num, xaf } from '../../utils/format';
import { channelName } from '../../i18n/labels';
import { TypeIcon } from './locationTypes';
import { LocationsMap } from './LocationMaps';

const TYPES = ['FIXED_POS', 'MOBILE', 'MARKET_AGENT'] as const;

export function LocationsListPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { can } = useAuth();
  const [q, setQ, search] = useDebouncedState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery(
    (page, size) => operationsApi.list({ q: search, type, active: status, page, size }), [search, type, status]);
  // The map shows every location matching the filters, not only the current page.
  const pins = useLoad(() => fetchAll((page, size) => operationsApi.list({ q: search, type, active: status, page, size })), [search, type, status]);
  const unplaced = (pins.data ?? []).filter(o => o.latitude == null || o.longitude == null).length;

  return (
    <>
      <PageHeader title={t('locations.list.title')} subtitle={t('locations.list.subtitle')} crumbs={[[t('locations.qr.crumbSales')]]}
        actions={can('ADMIN') && <button className="btn gold" onClick={() => nav('/locations/new')}><Plus size={18} />{t('locations.list.add')}</button>} />
      <ErrorNote error={error} retry={reload} />
      <KpiRow>
        <Kpi tone="teal" icon={<MapPin />} value={num(summary?.total ?? 0)} label={t('locations.list.totalLocations')} />
        <Kpi tone="green" icon={<Store />} value={num(summary?.FIXED_POS ?? 0)} label={t('locations.list.fixedPos')} />
        <Kpi tone="blue" icon={<Bike />} value={num(summary?.MOBILE ?? 0)} label={t('locations.list.mobileBaristas')} />
        <Kpi tone="purple" icon={<Users />} value={num(summary?.MARKET_AGENT ?? 0)} label={t('locations.list.marketAgents')} />
      </KpiRow>
      <div className="grid-locations">
      <Panel className="map-panel">
        <LocationsMap locations={pins.data ?? []} onOpen={id => nav(`/locations/${id}`)} />
        {unplaced > 0 && <p className="muted small map-note">{t('locations.list.unplaced', { count: unplaced })}</p>}
      </Panel>
      <Panel title={t('locations.list.listTitle', { count: Number(data?.total ?? 0) })}>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={t('locations.list.searchPlaceholder')} />
          <SelectFilter label={t('locations.list.type')} value={type} onChange={setType} allLabel={t('locations.list.allTypes')}
            options={TYPES.map(c => [c, channelName(t, c)] as [string, string])} />
          <SelectFilter label={t('locations.list.status')} value={status} onChange={setStatus} allLabel={t('locations.list.allStatus')}
            options={[['true', t('locations.list.active')], ['false', t('locations.list.inactive')]]} />
        </FilterBar>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('locations.qr.emptyTitle'), text: t('locations.list.emptyText') }}>
          <DataTable rows={items} rowKey={o => o.id} onRowClick={o => nav(`/locations/${o.id}`)} columns={[
            { header: t('locations.list.locationCode'), cell: o => <TitleCell lead={<TypeIcon type={o.type} />} title={o.name} sub={o.code} /> },
            { header: t('locations.list.type'), cell: o => <TypePill type={o.type} /> },
            { header: t('locations.list.city'), cell: o => o.city ?? '—' },
            { header: t('locations.list.todaysSales'), align: 'right', cell: o => xaf(o.today_xaf ?? 0) },
            { header: t('locations.list.assignedSellers'), cell: o => o.seller_names ?? <span className="muted">{t('locations.list.unassigned')}</span> },
            { header: t('locations.list.status'), cell: o => <StatusPill active={o.active} /> },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      </div>
    </>
  );
}
