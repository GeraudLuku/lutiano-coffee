import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Field, FormModal, Note } from '../../components/ui';

/** Deactivation needs a reason. It signs the person out everywhere; history and outstanding records are kept. */
export function DeactivateModal({ userId, name, seller, onClose, onDone }: { userId: string; name: string; seller: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const { busy, error, run } = useAction();
  async function submit() {
    if (await run(() => staffApi.deactivate(userId, reason), t('users.deactivate.done', { name }))) onDone();
  }
  return (
    <FormModal title={t('users.deactivate.title', { name })} submitLabel={t('users.deactivate.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <p>{t('users.deactivate.body', { name })}</p>
      {seller && <Note>{t('users.deactivate.openShift')}</Note>}
      <Field label={t('users.deactivate.reason')} required><textarea className="input" rows={3} value={reason} onChange={e => setReason(e.target.value)} required maxLength={500} /></Field>
    </FormModal>
  );
}
