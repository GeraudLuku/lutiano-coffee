import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Field, FormModal } from '../../components/ui';

export function ResetAccessModal({ userId, name, onClose }: { userId: string; name: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  async function submit() {
    if (await run(() => staffApi.resetPassword(userId, password), t('users.reset.done'))) onClose();
  }
  return (
    <FormModal title={t('users.reset.title')} submitLabel={t('users.reset.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <p>{t('users.reset.body', { name })}</p>
      <Field label={t('users.reset.password')} required hint={t('users.reset.passwordHint')}>
        <input className="input" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} minLength={10} maxLength={72} required />
      </Field>
    </FormModal>
  );
}
