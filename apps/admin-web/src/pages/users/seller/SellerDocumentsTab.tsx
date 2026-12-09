import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Download, FileText, Upload, X } from 'lucide-react';
import { staffApi } from '../../../api/services';
import { useAction } from '../../../hooks/useAction';
import { DataTable, Empty, ErrorNote, Field, FormGrid, FormModal, Note, Panel, Pill, TitleCell } from '../../../components/ui';
import { EligibilityPill } from '../../../components/domain';
import { useSharedLabels } from '../../../i18n/shared';
import { date, dateTime, doualaDate } from '../../../utils/format';
import { saveFile } from '../../../utils/files';
import type { DocumentType, SellerDocument, StaffDetail } from '../../../types/models';
import { DOCUMENT_TYPES } from '../../../utils/codes';

const STATUS_TONE: Record<SellerDocument['status'], string> = { PENDING: 'amber', VERIFIED: 'green', REJECTED: 'red' };

/** Eligibility documents: upload, review (verify / reject with reason), download. Files are private to administrators. */
export function SellerDocumentsTab({ user, onChanged }: { user: StaffDetail; onChanged: () => void }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const [uploading, setUploading] = useState(false);
  const [rejecting, setRejecting] = useState<SellerDocument | null>(null);
  const action = useAction();
  const today = doualaDate();
  const statusLabel: Record<SellerDocument['status'], string> = { PENDING: t('users.documents.pending'), VERIFIED: t('users.documents.verified'), REJECTED: t('users.documents.rejected') };

  async function verify(d: SellerDocument) {
    if (await action.run(() => staffApi.verifyDocument(user.id, d.id), t('users.documents.verified_done', { type: S.documentType(d.doc_type) }))) onChanged();
  }
  async function download(d: SellerDocument) {
    await action.run(async () => saveFile(await staffApi.documentFile(user.id, d.id), d.file_name));
  }

  return (
    <div className="stack">
      <Panel title={t('users.documents.title')} icon={<FileText size={19} />}
        action={<button className="btn gold sm" onClick={() => setUploading(true)}><Upload size={15} />{t('users.documents.upload')}</button>}>
        <p><EligibilityPill eligibility={user.eligibility} /> <span className="muted small">{t('users.documents.requiredNote', { list: user.eligibility?.required.map(x => S.documentType(x)).join(', ') ?? '' })}</span></p>
        <ErrorNote error={action.error} />
        {!user.documents?.length ? <Empty title={t('users.documents.emptyTitle')} text={t('users.documents.emptyText')} /> : (
          <DataTable rows={user.documents} rowKey={d => d.id} columns={[
            { header: t('users.documents.colDocument'), cell: d => <TitleCell title={S.documentType(d.doc_type)} sub={d.file_name} /> },
            { header: t('users.documents.colExpires'), cell: d => (d.expires_on
              ? <span className={d.expires_on < today ? 'warn' : ''}>{date(`${d.expires_on}T12:00:00Z`)}{d.expires_on < today ? ` ${t('users.documents.expired')}` : ''}</span>
              : t('users.documents.noExpiry')) },
            { header: t('users.documents.colUploaded'), cell: d => <TitleCell title={dateTime(d.uploaded_at)} sub={d.uploaded_by_name ?? undefined} /> },
            { header: t('users.documents.colStatus'), cell: d => <TitleCell title={<Pill tone={STATUS_TONE[d.status]}>{statusLabel[d.status]}</Pill>} sub={[d.reviewed_by_name, d.review_note].filter(Boolean).join(': ') || undefined} /> },
            { header: '', align: 'right', cell: d => (
              <div className="row-actions">
                <button className="btn sm" onClick={() => download(d)} aria-label={t('users.documents.download', { name: d.file_name })}><Download size={14} />{t('users.documents.view')}</button>
                {d.status !== 'VERIFIED' && <button className="btn sm gold" disabled={action.busy} onClick={() => verify(d)}><Check size={14} />{t('users.documents.verify')}</button>}
                {d.status === 'PENDING' && <button className="btn sm" disabled={action.busy} onClick={() => setRejecting(d)}><X size={14} />{t('users.documents.reject')}</button>}
              </div>
            ) },
          ]} />
        )}
        <Note>{t('users.documents.privacy')}</Note>
      </Panel>
      {uploading && <UploadModal userId={user.id} onClose={() => setUploading(false)} onDone={() => { setUploading(false); onChanged(); }} />}
      {rejecting && <RejectModal userId={user.id} doc={rejecting} onClose={() => setRejecting(null)} onDone={() => { setRejecting(null); onChanged(); }} />}
    </div>
  );
}

function UploadModal({ userId, onClose, onDone }: { userId: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const [type, setType] = useState<DocumentType>('NATIONAL_ID');
  const [expiresOn, setExpiresOn] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const { busy, error, setError, run } = useAction();
  async function submit() {
    if (!file) { setError(t('users.documents.chooseFile')); return; }
    if (file.size > 10 * 1024 * 1024) { setError(t('users.documents.tooBig')); return; }
    if (await run(() => staffApi.uploadDocument(userId, { type, expiresOn, note, file }), t('users.documents.uploaded'))) onDone();
  }
  return (
    <FormModal title={t('users.documents.uploadTitle')} submitLabel={t('users.documents.uploadSubmit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <FormGrid>
        <Field label={t('users.documents.type')} required>
          <select className="input" value={type} onChange={e => setType(e.target.value as DocumentType)}>
            {DOCUMENT_TYPES.map(k => <option key={k} value={k}>{S.documentType(k)}</option>)}
          </select>
        </Field>
        <Field label={t('users.documents.expiry')} hint={t('users.documents.expiryHint')}><input className="input" type="date" value={expiresOn} onChange={e => setExpiresOn(e.target.value)} /></Field>
      </FormGrid>
      <Field label={t('users.documents.file')} required hint={t('users.documents.fileHint')}>
        <input className="input" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} required />
      </Field>
      <Field label={t('users.documents.note')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={500} /></Field>
    </FormModal>
  );
}

function RejectModal({ userId, doc, onClose, onDone }: { userId: string; doc: SellerDocument; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  async function submit() {
    if (await run(() => staffApi.rejectDocument(userId, doc.id, note), t('users.documents.rejected_done'))) onDone();
  }
  return (
    <FormModal title={t('users.documents.rejectTitle', { type: S.documentType(doc.doc_type) })} submitLabel={t('users.documents.rejectSubmit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('users.documents.rejectReason')} required hint={t('users.documents.rejectHint')}><textarea className="input" rows={3} value={note} onChange={e => setNote(e.target.value)} required maxLength={500} /></Field>
    </FormModal>
  );
}
