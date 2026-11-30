import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, MessageSquare, RotateCw, XCircle } from 'lucide-react';
import { notificationsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { DataTable, ErrorNote, FilterBar, LabelPill, Pager, Panel, SearchInput, SelectFilter, StatCard, StatRow, TitleCell, ListState } from '../../components/ui';
import { dateTime, num } from '../../utils/format';
import type { DeliveryStatus } from '../../types/models';

const STATUSES: DeliveryStatus[] = ['QUEUED', 'SENT', 'LOGGED', 'FAILED', 'SKIPPED'];
const TONE: Record<DeliveryStatus, string> = { QUEUED: 'blue', SENT: 'green', LOGGED: 'purple', FAILED: 'red', SKIPPED: 'grey' };

/** Every message the platform tried to send, newest first. Numbers are masked and codes are never stored. */
export function DeliveryLogTab() {
  const { t } = useTranslation();
  const l = 'notifications.log';
  const [q, setQ, search] = useDebouncedState('');
  const [status, setStatus] = useState('');
  const [event, setEvent] = useState('');
  const events = useLoad(() => notificationsApi.allEvents(), []);
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery((page, size) => notificationsApi.deliveries({ status, event, q: search, page, size }), [status, event, search]);
  const action = useAction();
  const statusMap = Object.fromEntries(STATUSES.map(k => [k, [t(`notifications.delivery.${k}`), TONE[k]]])) as Record<DeliveryStatus, [string, string]>;
  return (
    <>
      <StatRow>
        <StatCard tone="blue" icon={<MessageSquare size={20} />} value={num(summary?.messages ?? 0)} label={t(`${l}.messages`)} />
        <StatCard tone="green" icon={<CheckCircle2 size={20} />} value={num(summary?.sent ?? 0)} label={t(`${l}.sentLogged`)} />
        <StatCard tone="red" icon={<XCircle size={20} />} value={num(summary?.failed ?? 0)} label={t(`${l}.failed`)} />
        <StatCard tone="amber" icon={<Clock size={20} />} value={num((summary?.skipped ?? 0) + (summary?.queued ?? 0))} label={t(`${l}.skippedQueued`)} />
      </StatRow>
      <Panel>
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={t(`${l}.searchPlaceholder`)} />
          <SelectFilter label={t(`${l}.status`)} value={status} onChange={setStatus} allLabel={t(`${l}.allStatuses`)} options={STATUSES.map(k => [k, t(`notifications.delivery.${k}`)] as [string, string])} />
          <SelectFilter label={t(`${l}.message`)} value={event} onChange={setEvent} allLabel={t(`${l}.allMessages`)} options={(events.data ?? []).map(e => [e.key, e.name] as [string, string])} />
        </FilterBar>
        <ErrorNote error={error || action.error} retry={reload} />
        <ListState loading={loading} data={data} items={items} empty={{ title: t(`${l}.emptyTitle`), text: t(`${l}.emptyText`) }}>
          <DataTable rows={items} rowKey={d => d.id} columns={[
            { header: t(`${l}.colWhen`), cell: d => dateTime(d.created_at) },
            { header: t(`${l}.colMessage`), cell: d => <TitleCell title={d.event_name} sub={d.language === 'fr' ? t(`${l}.french`) : t(`${l}.english`)} /> },
            { header: t(`${l}.colTo`), cell: d => <TitleCell title={d.recipient_name ?? '—'} sub={d.phone_masked || undefined} /> },
            { header: t(`${l}.colText`), cell: d => <span className="sms-body">{d.body}</span> },
            { header: t(`${l}.colStatus`), cell: d => <TitleCell title={<LabelPill map={statusMap} value={d.status} />} sub={d.error ?? undefined} /> },
            { header: '', align: 'right', cell: d => d.resendable && (
              <button className="btn sm" disabled={action.busy} onClick={() => action.run(() => notificationsApi.resend(d.id), t(`${l}.resent`)).then(r => r && reload())}><RotateCw size={14} />{t(`${l}.resend`)}</button>) },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
    </>
  );
}
