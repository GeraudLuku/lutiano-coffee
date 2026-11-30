import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cashApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Facts, Field, FormModal, Note } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { cashLabels } from '../../i18n/labels';
import type { CashRemittance } from '../../types/models';

/** The recipient confirms the cash actually received. A different amount marks the remittance disputed and needs an explanation. */
export function AcknowledgeModal({ remittance: r, onClose, onDone }: { remittance: CashRemittance; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = cashLabels(t);
  const [received, setReceived] = useState(String(r.amount_xaf));
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const differs = received !== '' && Number(received) !== Number(r.amount_xaf);

  async function submit() {
    const ok = await run(() => cashApi.acknowledge(r.id, Number(received), note || undefined),
      differs ? t('cash.acknowledge.disputedSaved') : t('cash.acknowledge.acknowledgedSaved'));
    if (ok) onDone();
  }

  return (
    <FormModal title={t('cash.acknowledge.title', { reference: r.reference })} submitLabel={differs ? t('cash.acknowledge.recordDifference') : t('cash.acknowledge.acknowledge')}
      busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Facts items={[
        [t('cash.acknowledge.from'), r.seller_name], [t('cash.acknowledge.method'), L.remittanceMethod(r.method)], [t('cash.acknowledge.recorded'), dateTime(r.recorded_at)],
        ...(r.bank_reference ? [[t('cash.acknowledge.depositSlip'), r.bank_reference] as [string, string]] : []), [t('cash.acknowledge.amountSent'), <b>{xaf(r.amount_xaf)}</b>],
      ]} />
      <Field label={r.method === 'BANK_DEPOSIT' ? t('cash.acknowledge.bankAmount') : t('cash.acknowledge.receivedAmount')} required>
        <input className="input" type="number" min={0} step={1} value={received} onChange={e => setReceived(e.target.value)} required />
      </Field>
      <Field label={differs ? t('cash.acknowledge.explain') : t('cash.acknowledge.note')} required={differs}>
        <textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} required={differs} maxLength={500} />
      </Field>
      {differs && <Note tone="warn">{t('cash.acknowledge.differs', { amount: xaf(Number(received) - Number(r.amount_xaf)) })}</Note>}
    </FormModal>
  );
}
