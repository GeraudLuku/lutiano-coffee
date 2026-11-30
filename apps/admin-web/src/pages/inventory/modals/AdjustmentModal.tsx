import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adjustmentsApi } from '../../../api/services';
import { useAction } from '../../../hooks/useAction';
import { Field, FormGrid, FormModal, Note } from '../../../components/ui';
import { CENTRAL } from '../../../utils/inventoryLabels';
import { ADJUSTMENT_FIXED, inventoryLabels } from '../../../i18n/labels';
import { num } from '../../../utils/format';
import type { AdjustmentReason, CentralStock, LocationStock, Operation } from '../../../types/models';

/** Requests a stock correction; it changes nothing until another manager approves. */
export function AdjustmentModal({ central, locationStock, operations, secondApprover, onClose, onDone }: {
  central: CentralStock[]; locationStock: LocationStock[]; operations: Operation[]; secondApprover: boolean; onClose: () => void; onDone: () => void;
}) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const [location, setLocation] = useState(CENTRAL);
  const [productId, setProductId] = useState('');
  const [reason, setReason] = useState<AdjustmentReason>('DAMAGED');
  const [direction, setDirection] = useState<1 | -1>(-1);
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, setError, run } = useAction();

  const reasons = (Object.keys(ADJUSTMENT_FIXED) as AdjustmentReason[]).filter(r => r !== 'RETURN_TO_CENTRAL' || location !== CENTRAL);
  const fixed = ADJUSTMENT_FIXED[reason] ?? 0;
  const sign = fixed === 0 ? direction : fixed;
  const products = useMemo(() => (location === CENTRAL
    ? central.map(c => ({ id: c.product_id, name: c.name, quantity: c.quantity }))
    : locationStock.filter(s => s.operation_id === location).map(s => ({ id: s.product_id, name: s.name, quantity: s.quantity }))), [location, central, locationStock]);
  const onHand = products.find(p => p.id === productId)?.quantity ?? 0;

  async function submit() {
    const qty = Number(quantity);
    if (sign < 0 && qty > onHand) { setError(t('inventory.adjustment.onlyHere', { quantity: num(onHand) })); return; }
    const ok = await run(() => adjustmentsApi.request({
      operationId: location === CENTRAL ? null : location, productId, quantityDelta: sign * qty, reason, note,
    }), t('inventory.adjustment.requested'));
    if (ok) onDone();
  }

  return (
    <FormModal title={t('inventory.adjustment.title')} submitLabel={t('inventory.adjustment.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('inventory.adjustment.location')} required>
        <select className="input" value={location} onChange={e => { setLocation(e.target.value); setProductId(''); if (e.target.value === CENTRAL && reason === 'RETURN_TO_CENTRAL') setReason('DAMAGED'); }}>
          <option value={CENTRAL}>{t('inventory.adjustment.central')}</option>
          {operations.map(o => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
        </select>
      </Field>
      <Field label={t('inventory.adjustment.product')} required hint={location !== CENTRAL && products.length === 0 ? t('inventory.adjustment.noStockHere') : undefined}>
        <select className="input" value={productId} onChange={e => setProductId(e.target.value)} required>
          <option value="">{t('inventory.adjustment.chooseProduct')}</option>
          {products.map(p => <option key={p.id} value={p.id}>{p.name} — {t('inventory.adjustment.onHand', { quantity: num(p.quantity) })}</option>)}
        </select>
      </Field>
      <FormGrid>
        <Field label={t('inventory.adjustment.reason')} required>
          <select className="input" value={reason} onChange={e => setReason(e.target.value as AdjustmentReason)}>
            {reasons.map(r => <option key={r} value={r}>{L.adjustmentReason(r)}</option>)}
          </select>
        </Field>
        {fixed === 0 ? (
          <Field label={t('inventory.adjustment.change')} required>
            <select className="input" value={direction} onChange={e => setDirection(Number(e.target.value) as 1 | -1)}>
              <option value={-1}>{t('inventory.adjustment.removeStock')}</option><option value={1}>{t('inventory.adjustment.addStock')}</option>
            </select>
          </Field>
        ) : <Field label={t('inventory.adjustment.change')}><input className="input" readOnly value={fixed < 0 ? t('inventory.adjustment.removeStock') : t('inventory.adjustment.addStock')} /></Field>}
      </FormGrid>
      <Field label={t('inventory.adjustment.quantity')} required hint={productId ? t('inventory.adjustment.onHand', { quantity: num(onHand) }) : undefined}>
        <input className="input" type="number" min={1} step={1} value={quantity} onChange={e => setQuantity(e.target.value)} required />
      </Field>
      <Field label={t('inventory.adjustment.explanation')} required><textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} required maxLength={500} /></Field>
      <Note>{reason === 'RETURN_TO_CENTRAL' ? t('inventory.adjustment.returnNote') : t('inventory.adjustment.stockAfter')}{secondApprover && t('inventory.adjustment.mustApprove')}</Note>
    </FormModal>
  );
}
