import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loyaltyApi, operationsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { Field, FormModal, Note } from '../../components/ui';
import { useLoyaltyLabels } from '../../i18n/shared';
import type { CustomerDetail } from '../../types/models';

/** Redeems a reward for a member after they explicitly confirm. The backend rechecks balance, conditions and stock. */
export function RedeemModal({ customer: c, onClose, onDone }: { customer: CustomerDetail; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.redeem';
  const rewards = useLoad(() => loyaltyApi.rewardsAll(), []);
  const ops = useLoad(() => operationsApi.all(), []);
  const [rewardId, setRewardId] = useState('');
  const [operationId, setOperationId] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const { busy, error, run } = useAction();
  const active = (rewards.data ?? []).filter(r => r.active);
  const reward = active.find(r => r.id === rewardId);

  async function submit() {
    const ok = await run(() => loyaltyApi.redeem({ customerId: c.id, rewardId, operationId: operationId || null, customerConfirmed: confirmed }),
      t(`${m}.done`, { name: reward?.name ?? t(`${m}.defaultName`) }));
    if (ok) onDone();
  }

  return (
    <FormModal title={t(`${m}.title`, { points: L.pts(c.points_balance) })} submitLabel={t(`${m}.submit`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t(`${m}.reward`)} required>
        <select className="input" value={rewardId} onChange={e => setRewardId(e.target.value)} required>
          <option value="">{t(`${m}.chooseReward`)}</option>
          {active.map(r => <option key={r.id} value={r.id} disabled={r.point_cost > c.points_balance}>{r.name} — {L.pts(r.point_cost)}{r.point_cost > c.points_balance ? t(`${m}.notEnough`) : ''}</option>)}
        </select>
      </Field>
      {reward?.requires_stock && (
        <Field label={t(`${m}.from`)} required hint={t(`${m}.fromHint`)}>
          <select className="input" value={operationId} onChange={e => setOperationId(e.target.value)}>
            <option value="">{t(`${m}.central`)}</option>{(ops.data ?? []).filter(o => o.active).map(o => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
          </select>
        </Field>
      )}
      {reward && <Note>{t(`${m}.note`, { spent: L.pts(reward.point_cost), after: L.pts(c.points_balance - reward.point_cost) })}</Note>}
      <label className="check-row">
        <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} required />
        <span>{t(`${m}.confirm`, { name: c.full_name, points: reward ? L.pts(reward.point_cost) : t(`${m}.theseP`) })}</span>
      </label>
    </FormModal>
  );
}
