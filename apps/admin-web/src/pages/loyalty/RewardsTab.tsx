import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Gift, Pencil, Plus } from 'lucide-react';
import { loyaltyApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ErrorNote, LabelPill, Pager, Panel, Switch, ListState } from '../../components/ui';
import { ProductImage } from '../../components/domain';
import { xaf } from '../../utils/format';
import { useLoyaltyLabels } from '../../i18n/shared';
import type { Reward, RewardType } from '../../types/models';
import { RewardModal } from './RewardModal';
import { REWARD_TYPES } from '../../utils/codes';

/** Design 8.3 Rewards Management: reward cards with an active toggle. */
export function RewardsTab() {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.rewards';
  const { items, pager, data, error, loading, reload } = usePagedQuery((page, size) => loyaltyApi.rewards({ page, size }), []);
  const [editing, setEditing] = useState<Reward | 'new' | null>(null);
  const action = useAction();
  const rewardMap = Object.fromEntries(REWARD_TYPES.map(k => [k, L.rewardType(k)])) as Record<RewardType, [string, string]>;

  const toggle = (r: Reward, active: boolean) => action.run(() => loyaltyApi.updateReward(r.id, {
    name: r.name, rewardType: r.reward_type, description: r.description ?? '', pointCost: r.point_cost, productId: r.product_id, requiresStock: r.requires_stock,
    discountPct: r.discount_pct, minPurchases: r.min_purchases, minSpendXaf: r.min_spend_xaf, active,
  }), t(active ? `${m}.activated` : `${m}.deactivated`)).then(reload);

  return (
    <Panel title={t(`${m}.title`)} action={<button className="btn gold sm" onClick={() => setEditing('new')}><Plus size={15} />{t(`${m}.create`)}</button>}>
      <ErrorNote error={error || action.error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t(`${m}.emptyTitle`) }}>
        <div className="reward-grid">
          {items.map(r => (
            <article key={r.id} className={`reward-card ${r.active ? '' : 'inactive'}`}>
              <div className="reward-img">{r.image_url ? <ProductImage url={r.image_url} /> : r.reward_type === 'DISCOUNT_VOUCHER' ? <span className="voucher">{r.discount_pct}%</span> : <Gift size={40} aria-hidden="true" />}</div>
              <h4>{r.name}</h4>
              <LabelPill map={rewardMap} value={r.reward_type} />
              <p className="muted small">
                {[r.product_name, r.requires_stock ? t(`${m}.usesStock`) : null, r.min_purchases ? t(`${m}.purchases`, { count: r.min_purchases }) : null,
                  r.min_spend_xaf ? t(`${m}.spent`, { amount: xaf(r.min_spend_xaf) }) : null, t(`${m}.redeemed`, { count: Number(r.redemptions) })].filter(Boolean).join(' · ')}
              </p>
              <footer>
                <b>{L.pts(r.point_cost)}</b>
                <Switch checked={r.active} onChange={v => toggle(r, v)} disabled={action.busy} label={r.active ? t(`${m}.active`) : t(`${m}.inactive`)} />
                <button className="icon-btn" aria-label={t(`${m}.editAria`, { name: r.name })} onClick={() => setEditing(r)}><Pencil size={15} /></button>
              </footer>
            </article>
          ))}
        </div>
      </ListState>
      <Pager {...pager} />
      {editing && <RewardModal reward={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
    </Panel>
  );
}
