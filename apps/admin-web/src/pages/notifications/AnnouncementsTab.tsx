import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Megaphone } from 'lucide-react';
import { announcementsApi, operationsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Field, FormModal, ListState, Note, Pager, Panel, Pill, Switch, TitleCell } from '../../components/ui';
import { dateTime, num } from '../../utils/format';
import { useSharedLabels } from '../../i18n/shared';
import type { Announcement, SellerRole } from '../../types/models';
import { SELLER_ROLES } from '../../utils/codes';

const AUDIENCES: Announcement['audience'][] = ['ALL_SELLERS', 'ROLE', 'OPERATION', 'CUSTOMERS'];

/** Messages to sellers: they appear in the Notifications of the Seller app. */
export function AnnouncementsTab() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const a = 'notifications.announcements';
  const [creating, setCreating] = useState(false);
  const [version, setVersion] = useState(0);
  const { data, items, error, loading, reload, pager } = usePagedQuery((page, size) => announcementsApi.list({ page, size }), [version]);
  const audienceLabel = (x: Announcement['audience']) => t(`notifications.audience.${x}`);
  return (
    <>
      <Panel title={t(`${a}.title`)} icon={<Megaphone size={19} />} action={<button className="btn gold" onClick={() => setCreating(true)}>{t(`${a}.new`)}</button>}>
        <Note>{t(`${a}.note`)}</Note>
        <ErrorNote error={error} retry={reload} />
        <ListState loading={loading} data={data} items={items} empty={{ title: t(`${a}.emptyTitle`) }}>
          <DataTable rows={items} rowKey={x => x.id} columns={[
            { header: t(`${a}.colSent`), cell: x => <TitleCell title={dateTime(x.created_at)} sub={x.created_by_name} /> },
            { header: t(`${a}.colMessage`), cell: x => <TitleCell title={<>{x.title} {x.important && <Pill tone="amber">{t(`${a}.important`)}</Pill>}</>} sub={x.body.length > 90 ? `${x.body.slice(0, 90)}…` : x.body} /> },
            { header: t(`${a}.colTo`), cell: x => <TitleCell title={audienceLabel(x.audience)} sub={x.audience === 'ROLE' && x.seller_role ? S.sellerRole(x.seller_role) : x.operation_name ?? undefined} /> },
            { header: t(`${a}.colSellers`), align: 'right', cell: x => num(x.recipient_count) },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {creating && <AnnouncementModal onClose={() => setCreating(false)} onDone={() => { setCreating(false); setVersion(v => v + 1); }} />}
    </>
  );
}

function AnnouncementModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const a = 'notifications.announcements';
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<Announcement['audience']>('ALL_SELLERS');
  const [sellerRole, setSellerRole] = useState<SellerRole>('MOBILE_BARISTA');
  const [operationId, setOperationId] = useState('');
  const [important, setImportant] = useState(false);
  const { busy, error, run } = useAction();
  const operations = useLoad(() => operationsApi.all(), []);
  const submit = async () => {
    const result = await run(() => announcementsApi.send({ title, body, audience, important, sellerRole: audience === 'ROLE' ? sellerRole : undefined, operationId: audience === 'OPERATION' ? operationId : undefined }), t(`${a}.sent`));
    if (result) onDone();
  };
  return (
    <FormModal title={t(`${a}.modalTitle`)} submitLabel={t(`${a}.send`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t(`${a}.titleField`)} required><input className="input" value={title} onChange={e => setTitle(e.target.value)} maxLength={150} required /></Field>
      <Field label={t(`${a}.message`)} required><textarea className="input" rows={5} value={body} onChange={e => setBody(e.target.value)} maxLength={2000} required /></Field>
      <Field label={t(`${a}.sendTo`)} required>
        <select className="input" value={audience} onChange={e => setAudience(e.target.value as Announcement['audience'])}>
          {AUDIENCES.map(k => <option key={k} value={k}>{t(`notifications.audience.${k}`)}</option>)}
        </select>
      </Field>
      {audience === 'ROLE' && (
        <Field label={t(`${a}.sellerRole`)} required>
          <select className="input" value={sellerRole} onChange={e => setSellerRole(e.target.value as SellerRole)}>
            {SELLER_ROLES.map(k => <option key={k} value={k}>{S.sellerRole(k)}</option>)}
          </select>
        </Field>
      )}
      {audience === 'OPERATION' && (
        <Field label={t(`${a}.operation`)} required>
          <select className="input" value={operationId} onChange={e => setOperationId(e.target.value)} required>
            <option value="">{t(`${a}.choose`)}</option>
            {(operations.data ?? []).filter(o => o.active).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </Field>
      )}
      <Field label={t(`${a}.importantField`)} group hint={t(`${a}.importantHint`)}>
        <Switch checked={important} onChange={setImportant} label={important ? t(`${a}.important`) : t(`${a}.normal`)} />
      </Field>
    </FormModal>
  );
}
