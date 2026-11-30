import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { transfersApi } from '../../../api/services';
import { useAction } from '../../../hooks/useAction';
import { Field, FormModal } from '../../../components/ui';
import { num } from '../../../utils/format';
import type { Allocation } from '../../../types/models';

/** Confirms the quantity that arrived at the location (normally done by the seller in the app). */
export function ConfirmReceiptModal({ allocation, onClose, onDone }: { allocation: Allocation; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [quantity, setQuantity] = useState(String(allocation.sent_quantity));
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const differs = Number(quantity) !== allocation.sent_quantity;
  const submit = async () => {
    if (await run(() => transfersApi.confirm(allocation.id, Number(quantity), note), differs ? t('inventory.confirmReceipt.savedDiff') : t('inventory.confirmReceipt.saved'))) onDone();
  };
  return (
    <FormModal title={t('inventory.confirmReceipt.title')} submitLabel={t('inventory.confirmReceipt.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <p>{t('inventory.confirmReceipt.sentTo', { quantity: num(allocation.sent_quantity), product: allocation.product_name, location: allocation.operation_name })}</p>
      <Field label={t('inventory.confirmReceipt.quantityReceived')} required>
        <input className="input" type="number" min={0} max={allocation.sent_quantity} step={1} value={quantity} onChange={e => setQuantity(e.target.value)} required />
      </Field>
      {differs && <Field label={t('inventory.confirmReceipt.reasonDiff')} required><textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} required maxLength={500} /></Field>}
    </FormModal>
  );
}
