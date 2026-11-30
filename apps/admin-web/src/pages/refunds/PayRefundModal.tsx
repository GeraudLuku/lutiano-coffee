import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { salesApi, refundsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ChoiceTiles, Field, FormGrid, FormModal, Note } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { refundLabels } from '../../i18n/labels';
import type { RefundDetail } from '../../types/models';

/**
 * Records a cash refund paid from an open cash shift (it must hold enough cash) or from a documented authorised
 * advance (unused cash is returned). The recipient must acknowledge receipt. Without a fund the refund stays approved but unpaid.
 */
export function PayRefundModal({ refund, onClose, onDone }: { refund: RefundDetail; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = refundLabels(t);
  const amount = Number(refund.amount_xaf);
  const shifts = useLoad(() => salesApi.openShifts(), []);
  const [source, setSource] = useState<'SHIFT' | 'ADVANCE'>('SHIFT');
  const [shiftId, setShiftId] = useState('');
  const [advanceReference, setAdvanceReference] = useState('');
  const [advance, setAdvance] = useState('');
  const [recipient, setRecipient] = useState(refund.customer_name ?? '');
  const [ack, setAck] = useState(false);
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();

  const open = shifts.data ?? [];
  const funded = open.filter(s => Number(s.expected_cash) >= amount);
  const advanceXaf = Number(advance) || 0;
  const unused = advanceXaf - amount;

  async function submit() {
    const ok = await run(() => refundsApi.pay(refund.id, {
      fundSource: source, recipientName: recipient, recipientAcknowledged: ack, note: note || undefined,
      ...(source === 'SHIFT' ? { shiftId } : { advanceReference, advanceAmountXaf: advanceXaf, advanceReturnedXaf: Math.max(unused, 0) }),
    }), t('refunds.pay.paid', { reference: refund.reference }));
    if (ok) onDone();
  }

  return (
    <FormModal title={t('refunds.pay.title', { amount: xaf(amount) })} submitLabel={t('refunds.pay.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('refunds.pay.fund')} required group>
        <ChoiceTiles name="fund" value={source} onChange={setSource} options={[
          { value: 'SHIFT', label: L.fund('SHIFT'), description: t('refunds.pay.shiftDesc') },
          { value: 'ADVANCE', label: L.fund('ADVANCE'), description: t('refunds.pay.advanceDesc') },
        ]} />
      </Field>
      {source === 'SHIFT' ? (
        <Field label={t('refunds.pay.cashShift')} required hint={shifts.loading ? t('refunds.pay.loading') : undefined}>
          <select className="input" value={shiftId} onChange={e => setShiftId(e.target.value)} required>
            <option value="">{t('refunds.pay.chooseShift')}</option>
            {open.map(s => (
              <option key={s.id} value={s.id} disabled={Number(s.expected_cash) < amount}>
                {t('refunds.pay.shiftOption', {
                  seller: s.seller_name, date: dateTime(s.opened_at), amount: xaf(s.expected_cash),
                  warn: Number(s.expected_cash) < amount ? t('refunds.pay.notEnough') : '',
                })}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <FormGrid>
          <Field label={t('refunds.pay.advanceRef')} required hint={t('refunds.pay.authHint')}>
            <input className="input" value={advanceReference} onChange={e => setAdvanceReference(e.target.value)} required maxLength={80} />
          </Field>
          <Field label={t('refunds.pay.advanceAmount')} required
            hint={advanceXaf > 0 ? (unused >= 0 ? t('refunds.pay.unusedHint', { amount: xaf(unused) }) : t('refunds.pay.advanceCover')) : undefined}>
            <input className="input" type="number" min={amount} step={1} value={advance} onChange={e => setAdvance(e.target.value)} required />
          </Field>
        </FormGrid>
      )}
      {source === 'SHIFT' && !shifts.loading && funded.length === 0 && (
        <Note tone="warn">{t('refunds.pay.noFund', { amount: xaf(amount) })}</Note>
      )}
      <Field label={t('refunds.pay.recipient')} required><input className="input" value={recipient} onChange={e => setRecipient(e.target.value)} required maxLength={150} /></Field>
      <label className="check-row">
        <input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} required />
        <span>{t('refunds.pay.confirmReceipt', {
          name: recipient || t('refunds.pay.theRecipient'), amount: xaf(amount),
          unused: source === 'ADVANCE' && unused > 0 ? t('refunds.pay.unusedReturned', { amount: xaf(unused) }) : '',
        })}</span>
      </label>
      <Field label={t('refunds.pay.note')}><textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} maxLength={500} /></Field>
      <Note>{t('refunds.pay.signSlip')}</Note>
    </FormModal>
  );
}
