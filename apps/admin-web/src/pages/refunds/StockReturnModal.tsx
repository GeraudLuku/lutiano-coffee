import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { refundsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { DataTable, Field, FormModal, Note } from '../../components/ui';
import type { RefundDetail } from '../../types/models';

/** Submits returned goods as CUSTOMER_RETURN stock adjustments; stock changes only once another manager approves them. */
export function StockReturnModal({ refund, secondApprover, onClose, onDone }: { refund: RefundDetail; secondApprover: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [qty, setQty] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const { busy, error, setError, run } = useAction();
  const lines = refund.returnable.filter(p => p.tracked && p.returnable > 0);

  async function submit() {
    const chosen = Object.entries(qty).map(([productId, q]) => ({ productId, quantity: Number(q) })).filter(l => l.quantity > 0);
    if (!chosen.length) { setError(t('refunds.stock.enterQty')); return; }
    const ok = await run(() => refundsApi.returnStock(refund.id, chosen, note), t('refunds.stock.saved'));
    if (ok) onDone();
  }

  return (
    <FormModal title={t('refunds.stock.title')} submitLabel={t('refunds.stock.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <p className="muted">{t('refunds.stock.onlyFit', { location: refund.operation_name })}</p>
      {lines.length === 0 ? <Note tone="warn">{t('refunds.stock.nothing')}</Note> : (
        <DataTable rows={lines} rowKey={p => p.product_id} columns={[
          { header: t('refunds.stock.product'), cell: p => p.product_name },
          { header: t('refunds.stock.sold'), align: 'right', cell: p => p.sold },
          { header: t('refunds.stock.alreadyReturned'), align: 'right', cell: p => p.returned },
          { header: t('refunds.stock.returning'), align: 'right', cell: p => (
            <input className="input qty" type="number" min={0} max={p.returnable} step={1} aria-label={t('refunds.stock.qtyLabel', { name: p.product_name })}
              value={qty[p.product_id] ?? ''} onChange={e => setQty(prev => ({ ...prev, [p.product_id]: e.target.value }))} placeholder="0" />) },
        ]} />
      )}
      <Field label={t('refunds.stock.condition')} required><textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} required maxLength={500} /></Field>
      <Note>{t('refunds.stock.approvalNote', { by: secondApprover ? t('refunds.stock.byManager') : '' })}</Note>
    </FormModal>
  );
}
