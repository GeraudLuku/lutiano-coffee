import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, FileText, ShieldAlert, Users } from 'lucide-react';
import { staffApi } from '../../api/services';
import { auditApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { useAction } from '../../hooks/useAction';
import { fetchAll } from '../../api/pages';
import { DataTable, ErrorNote, FilterBar, Pager, Panel, Pill, SearchInput, SelectFilter, StatCard, ListState } from '../../components/ui';
import { dateTime, humanize, num } from '../../utils/format';
import { saveFile, toCsv } from '../../utils/files';
import { useSharedLabels } from '../../i18n/shared';

const MODULES = ['sale', 'product', 'allocation', 'operation', 'staff_user', 'cash_shift'];

export function AuditTab() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const a = 'settings.audit';
  const [q, setQ, search] = useDebouncedState('');
  const [module, setModule] = useState('');
  const [action, setAction] = useState('');
  const [actorId, setActorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const people = useLoad(() => staffApi.all(), []);
  const actions = useLoad(() => auditApi.actions(), []);
  const filters = { q: search, entityType: module, action, actorId, from, to };
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery((page, size) => auditApi.list({ ...filters, page, size }), [search, module, action, actorId, from, to]);
  const exporting = useAction();

  const exportCsv = () => exporting.run(async () => saveFile(toCsv((await fetchAll((page, size) => auditApi.list({ ...filters, page, size }), 5000)).map(e => ({ ...e, created_at: dateTime(e.created_at), action: t(`audit.actions.${e.action}`, { defaultValue: humanize(e.action) }) })),
    [['created_at', t(`${a}.csvDate`)], ['actor_name', t(`${a}.csvUser`)], ['action', t(`${a}.csvAction`)], ['entity_type', t(`${a}.csvModule`)], ['details', t(`${a}.csvDetails`)], ['ip', t(`${a}.csvIp`)]]), t(`${a}.file`)));

  return (
    <>
      <div className="stats3">
        <StatCard tone="amber" icon={<FileText size={20} />} value={num(summary?.events ?? 0)} label={t(`${a}.logEntries`)} />
        <StatCard tone="blue" icon={<Users size={20} />} value={num(summary?.users ?? 0)} label={t(`${a}.uniqueUsers`)} />
        <StatCard tone="red" icon={<ShieldAlert size={20} />} value={num(summary?.critical ?? 0)} label={t(`${a}.critical`)} />
        <div className="stat-actions"><button className="btn gold" onClick={exportCsv} disabled={!data?.total || exporting.busy}><Download size={16} />{exporting.busy ? t(`${a}.exporting`) : t(`${a}.export`)}</button></div>
      </div>
      <ErrorNote error={error || exporting.error} retry={reload} />
      <Panel title={t(`${a}.recent`)}>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={t(`${a}.search`)} />
          <label className="inline-date"><span>{t(`${a}.from`)}</span><input className="input" type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} /></label>
          <label className="inline-date"><span>{t(`${a}.to`)}</span><input className="input" type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} /></label>
          <SelectFilter label={t(`${a}.user`)} value={actorId} onChange={setActorId} allLabel={t(`${a}.allUsers`)} options={(people.data ?? []).map(u => [u.id, u.full_name] as [string, string])} />
          <SelectFilter label={t(`${a}.module`)} value={module} onChange={setModule} allLabel={t(`${a}.allModules`)} options={MODULES.map(k => [k, S.module(k)[0]] as [string, string])} />
          <SelectFilter label={t(`${a}.action`)} value={action} onChange={setAction} allLabel={t(`${a}.allActions`)} options={(actions.data ?? []).map(x => [x, t(`audit.actions.${x}`, { defaultValue: humanize(x) })] as [string, string])} />
        </FilterBar>
        <ListState loading={loading} data={data} items={items} empty={{ title: t(`${a}.empty`) }}>
          <DataTable rows={items} rowKey={e => e.id ?? e.created_at} columns={[
            { header: t(`${a}.colDate`), cell: e => dateTime(e.created_at) },
            { header: t(`${a}.user`), cell: e => e.actor_name ?? t(`${a}.system`) },
            { header: t(`${a}.colAction`), cell: e => <Pill tone="blue">{t(`audit.actions.${e.action}`, { defaultValue: humanize(e.action) })}</Pill> },
            { header: t(`${a}.colModule`), cell: e => { const [label, tone] = S.module(e.entity_type ?? ''); return <Pill tone={tone}>{label}</Pill>; } },
            { header: t(`${a}.colDetails`), cell: e => e.details ?? '—' },
            { header: t(`${a}.colIp`), cell: e => e.ip ?? '—' },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
    </>
  );
}
