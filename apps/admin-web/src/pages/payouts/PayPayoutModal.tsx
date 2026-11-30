import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { payoutsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Field, FormModal, Note } from '../../components/ui';
import { xaf } from '../../utils/format';
import { payoutLabels } from '../../i18n/labels';
import type { PayoutDetail } from '../../types/models';

/** Confirms the money was handed over. Mobile money needs the provider's transaction reference (it can be used for one payout only). */
export function PayPayoutModal({ payout, onClose, onDone }: { payout: PayoutDetail; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = payoutLabels(t);
  const mobile = payout.method !== 'CASH';
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  async function submit() {
    if (await run(() => payoutsApi.pay(payout.id, { providerReference: mobile ? reference : undefined, note: note || undefined }),
      t('payouts.pay.paid', { reference: payout.reference }))) onDone();
  }
  return (
    <FormModal title={t('payouts.pay.title', { amount: xaf(payout.amount_xaf) })} submitLabel={t('payouts.pay.confirm')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Note>{mobile
        ? t('payouts.pay.noteMobile', { method: L.method(payout.method), amount: xaf(payout.amount_xaf), name: payout.destination_name, phone: payout.destination_phone })
        : t('payouts.pay.noteCash', { amount: xaf(payout.amount_xaf), name: payout.seller_name })}{t('payouts.pay.afterwards')}</Note>
      {mobile && (
        <Field label={t('payouts.pay.providerRef')} required hint={t('payouts.pay.providerRefHint')}>
          <input className="input" value={reference} onChange={e => setReference(e.target.value)} required maxLength={80} />
        </Field>
      )}
      <Field label={t('payouts.pay.note')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder={t('payouts.pay.optional')} /></Field>
    </FormModal>
  );
}
