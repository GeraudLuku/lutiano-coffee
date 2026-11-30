import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { payoutsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Field, FormModal, Note } from '../../components/ui';
import { payoutLabels } from '../../i18n/labels';
import type { PayoutDestination } from '../../types/models';

/** Verifies a payout number with the code that was sent to it by SMS: the seller reads the code out. */
export function VerifyNumberModal({ destination: d, onClose, onDone }: { destination: PayoutDestination; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = payoutLabels(t);
  const [code, setCode] = useState('');
  const { busy, error, run, setError } = useAction();
  const submit = async () => { if (await run(() => payoutsApi.verifyDestination(d.id, code), t('payouts.verify.verified', { phone: d.phone }))) onDone(); };
  async function resend() {
    setError('');
    if (await run(() => payoutsApi.resendCode(d.id), t('payouts.verify.resent'))) setCode('');
  }
  return (
    <FormModal title={t('payouts.verify.title')} submitLabel={t('payouts.verify.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Note>{t('payouts.verify.info', { method: L.method(d.provider), phone: d.phone, name: d.seller_name })}</Note>
      <Field label={t('payouts.verify.codeLabel')} required>
        <input className="input" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} required autoFocus />
      </Field>
      <button type="button" className="link-btn" disabled={busy} onClick={resend}>{t('payouts.verify.resend')}</button>
    </FormModal>
  );
}
