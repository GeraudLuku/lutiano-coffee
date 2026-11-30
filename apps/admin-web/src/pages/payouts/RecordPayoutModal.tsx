import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { payoutsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { fetchAll } from '../../api/pages';
import { ChoiceTiles, Field, FormGrid, FormModal, Note } from '../../components/ui';
import { xaf } from '../../utils/format';
import { periodLabel } from '../../utils/payouts';
import { dateLocale } from '../../i18n';
import { payoutLabels } from '../../i18n/labels';
import type { PayoutMethod } from '../../types/models';

/**
 * Records a payout the company makes (or made) outside LUTIANO: against one finalised period of the seller, for all or
 * part of what is left. Mobile money needs the seller's verified number. Above the approval threshold another
 * administrator approves it before it can be paid.
 */
export function RecordPayoutModal({ sellerId: preset, onClose, onDone }: { sellerId?: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = payoutLabels(t);
  const nav = useNavigate();
  const sellers = useLoad(() => (preset ? Promise.resolve([]) : fetchAll((page, size) => payoutsApi.balances({ owedOnly: true, page, size }))), [preset]);
  const [sellerId, setSellerId] = useState(preset ?? '');
  const seller = useLoad(() => (sellerId ? payoutsApi.balance(sellerId) : Promise.resolve(null)), [sellerId]);
  const periods = useLoad(() => (sellerId ? fetchAll((page, size) => payoutsApi.periods(sellerId, { openOnly: true, page, size })) : Promise.resolve([])), [sellerId]);
  const settings = useLoad(() => payoutsApi.settings(), []);
  const [periodId, setPeriodId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PayoutMethod>('CASH');
  const [note, setNote] = useState('');
  const { busy, error, setError, run } = useAction();

  const open = periods.data ?? [];
  const period = open.find(p => p.period_id === periodId);
  // Open on the oldest period with something left, paying all of it unless changed.
  useEffect(() => {
    const oldest = [...open].sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0];
    setPeriodId(oldest?.period_id ?? '');
  }, [open.length, sellerId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setAmount(period ? String(period.remaining_xaf) : ''); }, [period?.period_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const verified = (seller.data?.destinations ?? []).find(d => d.provider === method && d.status === 'VERIFIED');
  const pending = (seller.data?.destinations ?? []).find(d => d.provider === method && d.status === 'PENDING');
  const value = Number(amount);
  const threshold = settings.data?.approvalThresholdXaf ?? 0;
  const needsApproval = value > threshold;
  const blocked = method !== 'CASH' && !verified;

  async function submit() {
    if (!period) { setError(t('payouts.record.choosePeriod')); return; }
    if (blocked) { setError(t('payouts.record.needsNumber', { method: L.method(method) })); return; }
    if (!Number.isInteger(value) || value <= 0) { setError(t('payouts.record.wholeAmount')); return; }
    if (value > period.remaining_xaf) { setError(t('payouts.record.atMost', { amount: xaf(period.remaining_xaf) })); return; }
    const saved = await run(() => payoutsApi.record({ sellerId, periodId, amountXaf: value, method, note: note || undefined }),
      needsApproval ? t('payouts.record.savedApproval') : t('payouts.record.saved'));
    if (saved) { onDone(); nav(`/payouts/${saved.id}`); }
  }

  return (
    <FormModal title={t('payouts.record.title')} submitLabel={t('payouts.record.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      {!preset && (
        <Field label={t('payouts.record.seller')} required>
          <select className="input" value={sellerId} onChange={e => setSellerId(e.target.value)} required>
            <option value="">{t('payouts.record.chooseSeller')}</option>
            {(sellers.data ?? []).map(s => <option key={s.seller_id} value={s.seller_id}>{s.full_name} · {t('payouts.record.owed', { amount: xaf(s.outstanding_xaf) })}</option>)}
          </select>
        </Field>
      )}
      {preset && seller.data && <Note>{t('payouts.record.sellerOwed', { name: seller.data.full_name, amount: xaf(seller.data.outstanding_xaf) })}</Note>}
      {sellerId && (
        <>
          <Field label={t('payouts.record.period')} required
            hint={periods.loading ? t('payouts.record.loadingPeriods') : open.length ? t('payouts.record.onlyFinalised') : t('payouts.record.nothingLeft')}>
            <select className="input" value={periodId} onChange={e => setPeriodId(e.target.value)} required>
              {open.map(p => <option key={p.period_id} value={p.period_id}>
                {t('payouts.record.periodOption', { period: periodLabel(p.starts_on, p.ends_on, dateLocale()), left: xaf(p.remaining_xaf), total: xaf(p.payable_xaf) })}
              </option>)}
            </select>
          </Field>
          <FormGrid>
            <Field label={t('payouts.record.amount')} required hint={period ? t('payouts.record.amountHint', { amount: xaf(period.remaining_xaf) }) : undefined}>
              <input className="input" type="number" min={1} max={period?.remaining_xaf} step={1} value={amount} onChange={e => setAmount(e.target.value)} required />
            </Field>
          </FormGrid>
          <Field label={t('payouts.record.paidBy')} required group>
            <ChoiceTiles name="method" value={method} onChange={setMethod} columns={3} options={(['CASH', 'MTN_MOMO', 'ORANGE_MONEY'] as PayoutMethod[]).map(m => ({
              value: m, label: L.method(m), description: m === 'CASH' ? t('payouts.record.cashDesc') : t('payouts.record.mobileDesc') }))} />
          </Field>
          {method !== 'CASH' && (verified
            ? <Note tone="ok">{t('payouts.record.willSend', { name: verified.account_name, phone: verified.phone })}</Note>
            : <Note tone="warn">{pending
              ? t('payouts.record.pendingNumber', { method: L.method(method), phone: pending.phone })
              : t('payouts.record.noNumber', { method: L.method(method) })}</Note>)}
          <Field label={t('payouts.record.note')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder={t('payouts.record.optional')} /></Field>
          {period && value > 0 && (needsApproval
            ? <Note>{threshold === 0 ? t('payouts.record.everyNeeds') : t('payouts.record.aboveThreshold', { amount: xaf(threshold) })} {t('payouts.record.anotherApproves')}</Note>
            : <Note tone="ok">{t('payouts.record.atOrBelow', { amount: xaf(threshold) })}</Note>)}
        </>
      )}
    </FormModal>
  );
}
