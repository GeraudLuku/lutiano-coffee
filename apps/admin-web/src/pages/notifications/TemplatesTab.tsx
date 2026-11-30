import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { notificationsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { DataTable, ErrorNote, Field, FilterBar, FormModal, Loading, Note, Pager, Panel, Pill, SearchInput, Switch, TitleCell } from '../../components/ui';
import { smsParts } from '../../utils/notifications';
import type { NotificationEvent } from '../../types/models';

/** Every message the platform can send, with its French and English text and an SMS on/off switch. */
export function TemplatesTab() {
  const { t } = useTranslation();
  const m = 'notifications.templates';
  const [q, setQ, search] = useDebouncedState('');
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => notificationsApi.events({ q: search, page, size }), [search]);
  const [editing, setEditing] = useState<NotificationEvent | null>(null);
  if (loading && !data) return <Loading />;
  return (
    <Panel>
      <Note>{t(`${m}.note`)}</Note>
      <FilterBar><SearchInput value={q} onChange={setQ} placeholder={t(`${m}.searchPlaceholder`)} /></FilterBar>
      <ErrorNote error={error} retry={reload} />
      <DataTable rows={items} rowKey={e => e.key} columns={[
        { header: t(`${m}.colMessage`), cell: e => <TitleCell title={e.name} sub={t(`notifications.audience.${e.audience}`)} /> },
        { header: t(`${m}.colType`), cell: e => <Pill tone={e.category === 'ESSENTIAL' ? 'navy' : 'purple'}>{e.category === 'ESSENTIAL' ? t(`${m}.essential`) : t(`${m}.marketing`)}</Pill> },
        { header: t(`${m}.sms`), cell: e => <Pill tone={e.sms_enabled ? 'green' : 'grey'}>{e.sms_enabled ? t(`${m}.on`) : t(`${m}.off`)}</Pill> },
        { header: t(`${m}.push`), cell: () => <Pill tone="grey">{t(`${m}.notAvailable`)}</Pill> },
        { header: t(`${m}.frenchText`), cell: e => <span className="sms-body">{e.fr}</span> },
        { header: '', align: 'right', cell: e => <button className="btn sm" onClick={() => setEditing(e)}><Pencil size={14} />{t(`${m}.edit`)}</button> },
      ]} />
      <Pager {...pager} />
      {editing && <TemplateModal event={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
    </Panel>
  );
}

function TemplateModal({ event, onClose, onDone }: { event: NotificationEvent; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const m = 'notifications.templates';
  const [fr, setFr] = useState(event.fr);
  const [en, setEn] = useState(event.en);
  const [sms, setSms] = useState(event.sms_enabled);
  const { busy, error, run } = useAction();
  const submit = async () => { if (await run(() => notificationsApi.saveEvent(event.key, { smsEnabled: sms, fr, en }), t(`${m}.saved`))) onDone(); };
  const count = (text: string) => t(`${m}.count`, { count: text.length, sms: smsParts(text) });
  return (
    <FormModal title={event.name} submitLabel={t(`${m}.save`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <p className="muted small">{t(`${m}.modalPlaceholders`, { list: event.placeholders.map(p => `{${p}}`).join('  ') })}</p>
      <Field label={t(`${m}.frText`)} required hint={count(fr)}><textarea className="input" rows={3} value={fr} onChange={e => setFr(e.target.value)} required maxLength={480} /></Field>
      <Field label={t(`${m}.enText`)} required hint={count(en)}><textarea className="input" rows={3} value={en} onChange={e => setEn(e.target.value)} required maxLength={480} /></Field>
      <Field label={t(`${m}.smsLabel`)} group hint={event.locked ? t(`${m}.codeLocked`) : !sms ? t(`${m}.smsOffHint`) : undefined}>
        <Switch checked={sms} onChange={setSms} label={sms ? t(`${m}.on`) : t(`${m}.off`)} disabled={event.locked} />
      </Field>
    </FormModal>
  );
}
