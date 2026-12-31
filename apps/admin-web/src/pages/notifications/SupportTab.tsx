import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Paperclip } from 'lucide-react';
import { supportApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Field, FilterBar, FormModal, ListState, Pager, Panel, Pill, SelectFilter, TitleCell } from '../../components/ui';
import { dateTime, num } from '../../utils/format';
import { saveFile } from '../../utils/files';
import type { SupportRequest, SupportStatus } from '../../types/models';

const STATUSES: SupportStatus[] = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];
const STATUS_TONE: Record<SupportStatus, string> = { OPEN: 'amber', IN_PROGRESS: 'blue', RESOLVED: 'green' };
/** The attachment types the API accepts and a browser can show safely. */
const VIEWABLE = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

/** Help requests from the apps, answered here (the reply shows in the sender's app), and event requests from the website, answered by phone or email. */
export function SupportTab() {
  const { t } = useTranslation();
  const s = 'notifications.support';
  const [status, setStatus] = useState('');
  const [requester, setRequester] = useState('');
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<SupportRequest | null>(null);
  const { data, items, summary, error, loading, reload, pager } = usePagedQuery(
    (page, size) => supportApi.list({ status: (status || undefined) as SupportStatus | undefined, requester: requester || undefined, page, size }), [status, requester, version]);
  const statusMap = Object.fromEntries(STATUSES.map(k => [k, [statusLabel(k), STATUS_TONE[k]]])) as Record<SupportStatus, [string, string]>;
  function statusLabel(k: SupportStatus) {
    return t(`${s}.${k === 'OPEN' ? 'open' : k === 'IN_PROGRESS' ? 'inProgress' : 'resolved'}`);
  }
  return (
    <>
      <Panel title={t(`${s}.title`)}>
        {summary && <p className="muted">{t(`${s}.summary`, { open: num(summary.open_count), progress: num(summary.in_progress), resolved: num(summary.resolved) })}</p>}
        <FilterBar>
          <SelectFilter label={t(`${s}.from`)} value={requester} onChange={setRequester} allLabel={t(`${s}.allFrom`)} options={[['STAFF', t(`${s}.sellers`)], ['CUSTOMER', t(`${s}.customers`)], ['WEBSITE', t(`${s}.website`)]]} />
          <SelectFilter label={t(`${s}.status`)} value={status} onChange={setStatus} allLabel={t(`${s}.allStatuses`)} options={STATUSES.map(k => [k, statusLabel(k)] as [string, string])} />
        </FilterBar>
        <ErrorNote error={error} retry={reload} />
        <ListState loading={loading} data={data} items={items} empty={{ title: t(`${s}.emptyTitle`), text: t(`${s}.emptyText`) }}>
          <DataTable rows={items} rowKey={r => r.id} columns={[
            { header: t(`${s}.colRequest`), cell: r => <TitleCell title={r.reference} sub={`${dateTime(r.created_at)} · ${r.user_name}${r.requester_type === 'CUSTOMER' ? t(`${s}.customerSuffix`) : r.requester_type === 'WEBSITE' ? t(`${s}.websiteSuffix`) : ''}`} /> },
            { header: t(`${s}.colSubject`), cell: r => <TitleCell title={<>{r.subject} {Number(r.has_attachment) > 0 && <Paperclip size={13} />}</>} sub={t(`${s}.type.${r.type}`)} /> },
            { header: t(`${s}.colStatus`), cell: r => <Pill tone={statusMap[r.status][1]}>{statusMap[r.status][0]}</Pill> },
            { header: '', align: 'right', cell: r => <button className="btn sm" onClick={() => setOpen(r)}>{r.reply || r.requester_type === 'WEBSITE' ? t(`${s}.view`) : t(`${s}.reply`)}</button> },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {open && <ReplyModal request={open} statusLabel={statusLabel} statuses={STATUSES} onClose={() => setOpen(null)} onDone={() => { setOpen(null); setVersion(v => v + 1); }} />}
    </>
  );
}

function ReplyModal({ request, statusLabel, statuses, onClose, onDone }: {
  request: SupportRequest; statusLabel: (k: SupportStatus) => string; statuses: SupportStatus[]; onClose: () => void; onDone: () => void;
}) {
  const { t } = useTranslation();
  const s = 'notifications.support';
  const [status, setStatus] = useState<SupportStatus>(request.status === 'OPEN' ? 'IN_PROGRESS' : request.status);
  const [reply, setReply] = useState(request.reply ?? '');
  const fromWebsite = request.requester_type === 'WEBSITE';
  const { busy, error, run } = useAction();
  const submit = async () => {
    if (await run(() => supportApi.reply(request.id, { status, reply: reply.trim() === (request.reply ?? '') ? undefined : reply }), t(fromWebsite ? `${s}.statusSaved` : `${s}.saved`))) onDone();
  };
  /** Opens images and PDFs in a new tab; anything else is downloaded, never rendered on the portal's origin. */
  async function download() {
    const blob = await supportApi.attachment(request.id);
    if (!VIEWABLE.includes(blob.type)) { saveFile(blob, request.attachment_name ?? 'attachment'); return; }
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  return (
    <FormModal title={t(`${s}.modalTitle`, { reference: request.reference, subject: request.subject })} submitLabel={t(`${s}.save`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <p><b>{request.user_name}</b> · {t(`${s}.type.${request.type}`)} · {dateTime(request.created_at)}</p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{request.description}</p>
      {fromWebsite && (
        <p>
          {request.contact_phone && <><a href={`tel:${request.contact_phone}`}>{request.contact_phone}</a> · <a href={`https://wa.me/${request.contact_phone.replace('+', '')}`} target="_blank" rel="noopener noreferrer">{t(`${s}.whatsapp`)}</a></>}
          {request.contact_email && <> · <a href={`mailto:${request.contact_email}`}>{request.contact_email}</a></>}
        </p>
      )}
      {Number(request.has_attachment) > 0 && <button type="button" className="btn sm" onClick={download}><Paperclip size={14} /> {request.attachment_name}</button>}
      <Field label={t(`${s}.statusField`)}>
        <select className="input" value={status} onChange={e => setStatus(e.target.value as SupportStatus)}>
          {statuses.map(k => <option key={k} value={k}>{statusLabel(k)}</option>)}
        </select>
      </Field>
      {fromWebsite ? <p className="muted">{t(`${s}.noAccount`)}</p> : (
        <Field label={t(`${s}.replyLabel`)} hint={t(`${s}.replyHint`)}>
          <textarea className="input" rows={5} value={reply} onChange={e => setReply(e.target.value)} maxLength={2000} />
        </Field>
      )}
    </FormModal>
  );
}
