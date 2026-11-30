import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { inventoryApi } from '../../../api/services';
import { useAction } from '../../../hooks/useAction';
import { Field, FormGrid, FormModal } from '../../../components/ui';
import { inventoryLabels } from '../../../i18n/labels';
import type { Product, ReceiptSource } from '../../../types/models';

const SOURCES: ReceiptSource[] = ['SUPPLIER', 'OPENING_BALANCE'];

/** Records stock arriving into central stock: a supplier delivery or an opening balance. */
export function ReceiptModal({ products, productId: initialProduct, onClose, onDone }: {
  products: Product[]; productId?: string; onClose: () => void; onDone: () => void;
}) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const [source, setSource] = useState<ReceiptSource>('SUPPLIER');
  const [productId, setProductId] = useState(initialProduct ?? '');
  const [quantity, setQuantity] = useState('');
  const [supplier, setSupplier] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();

  async function submit() {
    const ok = await run(() => inventoryApi.recordReceipt({ productId, quantity: Number(quantity), source, supplier, reference, note }),
      source === 'SUPPLIER' ? t('inventory.receipt.supplierRecorded') : t('inventory.receipt.openingRecorded'));
    if (ok !== undefined) onDone();
  }

  return (
    <FormModal title={t('inventory.receipt.title')} submitLabel={t('inventory.receipt.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <p className="muted">{t('inventory.receipt.desc')}</p>
      <Field label={t('inventory.receipt.type')} required>
        <select className="input" value={source} onChange={e => setSource(e.target.value as ReceiptSource)}>
          {SOURCES.map(k => <option key={k} value={k}>{L.receiptSource(k)}</option>)}
        </select>
      </Field>
      <Field label={t('inventory.receipt.product')} required>
        <select className="input" value={productId} onChange={e => setProductId(e.target.value)} required>
          <option value="">{t('inventory.receipt.chooseProduct')}</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
        </select>
      </Field>
      <FormGrid>
        <Field label={t('inventory.receipt.quantityReceived')} required><input className="input" type="number" min={1} step={1} value={quantity} onChange={e => setQuantity(e.target.value)} required /></Field>
        <Field label={t('inventory.receipt.invoice')}><input className="input" value={reference} onChange={e => setReference(e.target.value)} maxLength={80} /></Field>
      </FormGrid>
      {source === 'SUPPLIER' && (
        <Field label={t('inventory.receipt.supplier')} required><input className="input" value={supplier} onChange={e => setSupplier(e.target.value)} required maxLength={150} /></Field>
      )}
      <Field label={t('inventory.receipt.note')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={500} /></Field>
    </FormModal>
  );
}
