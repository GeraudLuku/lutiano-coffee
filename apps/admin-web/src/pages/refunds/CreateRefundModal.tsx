import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { refundsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Facts, Field, FormGrid, FormModal, Note } from '../../components/ui';
import { xaf } from '../../utils/format';
import { refundLabels } from '../../i18n/labels';
import type { RefundableSale, RefundDetail, RefundReason } from '../../types/models';

/** Requests a full or partial refund on a sale. Opened from a sale (saleId) or from the refunds list (look up by reference). */
export function CreateRefundModal({ saleId, onClose, onDone }: { saleId?: string; onClose: () => void; onDone: (r: RefundDetail) => void }) {
  const { t } = useTranslation();
  const L = refundLabels(t);
  const [reference, setReference] = useState('');
  const [sale, setSale] = useState<RefundableSale | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState<RefundReason>('DAMAGED_PRODUCT');
  const [note, setNote] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const lookup = useAction();
  const save = useAction();

  async function find(q: { saleId?: string; saleReference?: string }) {
    const s = await lookup.run(() => refundsApi.sale(q));
    if (s) { setSale(s); setAmount(String(s.refundable_xaf)); }
  }
  useEffect(() => { if (saleId) void find({ saleId }); }, [saleId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit() {
    if (!sale) { if (reference.trim()) await find({ saleReference: reference.trim() }); return; }
    const r = await save.run(() => refundsApi.request({
      saleId: sale.id, amountXaf: Number(amount), reason, note: note || undefined,
      ...(sale.customer_id ? {} : { customerName: customerName || undefined, customerPhone: customerPhone || undefined }),
    }), t('refunds.create.saved'));
    if (r) onDone(r);
  }

  const value = Number(amount);
  const nothingLeft = sale != null && sale.refundable_xaf <= 0;
  return (
    <FormModal title={t('refunds.create.title')} submitLabel={sale ? t('refunds.create.requestRefund') : t('refunds.create.findSale')}
      busy={lookup.busy || save.busy} error={lookup.error || save.error} onSubmit={submit} onClose={onClose}>
      {!saleId && (
        <Field label={t('refunds.create.originalRef')} required hint={t('refunds.create.example')}>
          <div className="input-action">
            <input className="input" value={reference} onChange={e => { setReference(e.target.value); setSale(null); }} placeholder="SL-…" required={!sale} autoFocus />
            <button type="button" className="btn" disabled={!reference.trim() || lookup.busy} onClick={() => find({ saleReference: reference.trim() })}>
              <Search size={15} />{t('refunds.create.findBtn')}</button>
          </div>
        </Field>
      )}
      {sale && (
        <>
          <Facts items={[
            [t('refunds.detail.sale'), sale.reference],
            [t('refunds.detail.customer'), sale.customer_id ? `${sale.customer_name} (${sale.customer_code}) · ${sale.customer_phone}` : t('refunds.create.anonymousSale')],
            [t('sales.detail.total'), xaf(sale.total_xaf)], [t('refunds.create.committed'), xaf(sale.committed_xaf)],
            [t('refunds.create.canStill'), <b>{xaf(sale.refundable_xaf)}</b>],
          ]} />
          {nothingLeft ? <Note tone="warn">{t('refunds.create.nothingLeft')}</Note> : (
            <>
              <FormGrid>
                <Field label={t('refunds.create.amount')} required hint={value === sale.total_xaf ? t('refunds.create.full') : value > 0 ? t('refunds.create.partial') : undefined}>
                  <input className="input" type="number" min={1} max={sale.refundable_xaf} step={1} value={amount} onChange={e => setAmount(e.target.value)} required />
                </Field>
                <Field label={t('refunds.create.reason')} required>
                  <select className="input" value={reason} onChange={e => setReason(e.target.value as RefundReason)}>
                    {(['DAMAGED_PRODUCT', 'WRONG_ITEM', 'PRODUCT_DEFECT', 'CUSTOMER_REQUEST', 'SERVICE_ISSUE', 'PRICING_ERROR', 'OTHER'] as RefundReason[]).map(r => <option key={r} value={r}>{L.reason(r)}</option>)}
                  </select>
                </Field>
                {!sale.customer_id && <>
                  <Field label={t('refunds.create.customerName')} hint={t('refunds.create.anonymousWho')}>
                    <input className="input" value={customerName} onChange={e => setCustomerName(e.target.value)} maxLength={150} />
                  </Field>
                  <Field label={t('refunds.create.customerPhone')}><input className="input" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} maxLength={30} placeholder="+237 6XX XX XX XX" /></Field>
                </>}
              </FormGrid>
              <Field label={reason === 'OTHER' ? t('refunds.create.explanation') : t('refunds.create.note')} required={reason === 'OTHER'}>
                <textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} required={reason === 'OTHER'} maxLength={500} />
              </Field>
              <Note>{t('refunds.create.info')}</Note>
            </>
          )}
        </>
      )}
    </FormModal>
  );
}
