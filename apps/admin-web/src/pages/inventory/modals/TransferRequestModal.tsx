import { useState } from 'react';
import { Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { transfersApi } from '../../../api/services';
import { useAction } from '../../../hooks/useAction';
import { Field, FormModal, Note } from '../../../components/ui';
import { num } from '../../../utils/format';
import type { CentralStock, Operation } from '../../../types/models';

export interface TransferPrefill { operationId?: string; productId?: string; quantity?: number }

/** Creates a transfer request. Nothing moves until a manager approves it. */
export function TransferRequestModal({ central, operations, prefill, secondApprover, onClose, onDone }: {
  central: CentralStock[]; operations: Operation[]; prefill?: TransferPrefill; secondApprover: boolean; onClose: () => void; onDone: () => void;
}) {
  const { t } = useTranslation();
  const [operationId, setOperationId] = useState(prefill?.operationId ?? '');
  const [productId, setProductId] = useState(prefill?.productId ?? '');
  const [quantity, setQuantity] = useState(prefill?.quantity ? String(prefill.quantity) : '');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const available = Number(central.find(c => c.product_id === productId)?.quantity ?? 0);

  async function submit() {
    if (await run(() => transfersApi.request(operationId, productId, Number(quantity), note), t('inventory.transferRequest.requested'))) onDone();
  }

  return (
    <FormModal title={t('inventory.transferRequest.title')} submitLabel={t('inventory.transferRequest.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('inventory.transferRequest.toLocation')} required>
        <select className="input" value={operationId} onChange={e => setOperationId(e.target.value)} required>
          <option value="">{t('inventory.transferRequest.chooseLocation')}</option>{operations.filter(o => o.active).map(o => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
        </select>
      </Field>
      <Field label={t('inventory.transferRequest.product')} required>
        <select className="input" value={productId} onChange={e => setProductId(e.target.value)} required>
          <option value="">{t('inventory.transferRequest.chooseProduct')}</option>
          {central.filter(c => c.active).map(c => <option key={c.product_id} value={c.product_id}>{t('inventory.transferRequest.inCentral', { name: c.name, quantity: num(c.quantity) })}</option>)}
        </select>
      </Field>
      <Field label={t('inventory.transferRequest.quantity')} required hint={productId ? t('inventory.transferRequest.qtyHint', { quantity: num(available) }) : undefined}>
        <input className="input" type="number" min={1} step={1} value={quantity} onChange={e => setQuantity(e.target.value)} required />
      </Field>
      <Field label={t('inventory.transferRequest.noteApprover')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder={t('inventory.transferRequest.notePlaceholder')} /></Field>
      <Note icon={<Truck size={16} />}>
        {t('inventory.transferRequest.flow')}{secondApprover && t('inventory.transferRequest.mustApprove')}
      </Note>
    </FormModal>
  );
}
