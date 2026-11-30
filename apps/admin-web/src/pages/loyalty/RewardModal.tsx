import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loyaltyApi, productsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { Field, FormGrid, FormModal, Note, Switch } from '../../components/ui';
import { useLoyaltyLabels } from '../../i18n/shared';
import type { Reward, RewardType } from '../../types/models';
import { REWARD_TYPES } from '../../utils/codes';

export function RewardModal({ reward, onClose, onDone }: { reward?: Reward; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.rewardModal';
  const products = useLoad(() => productsApi.all('sellable'), []);
  const [name, setName] = useState(reward?.name ?? '');
  const [type, setType] = useState<RewardType>(reward?.reward_type ?? 'FREE_PRODUCT');
  const [description, setDescription] = useState(reward?.description ?? '');
  const [cost, setCost] = useState(String(reward?.point_cost ?? ''));
  const [productId, setProductId] = useState(reward?.product_id ?? '');
  const [requiresStock, setRequiresStock] = useState(reward?.requires_stock ?? true);
  const [discount, setDiscount] = useState(String(reward?.discount_pct ?? 10));
  const [minPurchases, setMinPurchases] = useState(String(reward?.min_purchases ?? 0));
  const [minSpend, setMinSpend] = useState(String(reward?.min_spend_xaf ?? 0));
  const [active, setActive] = useState(reward?.active ?? true);
  const { busy, error, run } = useAction();
  const voucher = type === 'DISCOUNT_VOUCHER';
  const product = (products.data ?? []).find(p => p.id === productId);

  async function submit() {
    const body = {
      name, rewardType: type, description, pointCost: Number(cost), productId: voucher ? null : productId || null,
      requiresStock: !voucher && !!productId && requiresStock, discountPct: voucher ? Number(discount) : null,
      minPurchases: Number(minPurchases) || 0, minSpendXaf: Number(minSpend) || 0, active,
    };
    const ok = await run(() => (reward ? loyaltyApi.updateReward(reward.id, body) : loyaltyApi.createReward(body)), t(reward ? `${m}.updated` : `${m}.created`));
    if (ok) onDone();
  }

  return (
    <FormModal title={t(reward ? `${m}.editTitle` : `${m}.createTitle`)} submitLabel={t(reward ? `${m}.save` : `${m}.create`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <FormGrid>
        <Field label={t(`${m}.name`)} required><input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={100} placeholder={t(`${m}.namePlaceholder`)} /></Field>
        <Field label={t(`${m}.type`)} required>
          <select className="input" value={type} onChange={e => setType(e.target.value as RewardType)}>
            {REWARD_TYPES.map(k => <option key={k} value={k}>{L.rewardType(k)[0]}</option>)}
          </select>
        </Field>
        <Field label={t(`${m}.pointCost`)} required><input className="input" type="number" min={1} value={cost} onChange={e => setCost(e.target.value)} required /></Field>
        {voucher
          ? <Field label={t(`${m}.discount`)} required><input className="input" type="number" min={1} max={100} value={discount} onChange={e => setDiscount(e.target.value)} required /></Field>
          : (
            <Field label={t(`${m}.product`)} required={type !== 'MERCHANDISE'}>
              <select className="input" value={productId} onChange={e => setProductId(e.target.value)} required={type !== 'MERCHANDISE'}>
                <option value="">{type === 'MERCHANDISE' ? t(`${m}.notCatalogue`) : t(`${m}.choose`)}</option>
                {(products.data ?? []).filter(p => p.kind !== 'PARENT').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          )}
      </FormGrid>
      {!voucher && productId && (
        <Field label={t(`${m}.stock`)} group hint={product && !product.track_stock ? t(`${m}.notTracked`) : t(`${m}.stockHint`)}>
          <Switch checked={requiresStock && !!product?.track_stock} disabled={!product?.track_stock} onChange={setRequiresStock} label={t(`${m}.deductStock`)} />
        </Field>
      )}
      <Field label={t(`${m}.description`)}><textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} maxLength={500} /></Field>
      <FormGrid>
        <Field label={t(`${m}.minPurchases`)} hint={t(`${m}.minPurchasesHint`)}><input className="input" type="number" min={0} value={minPurchases} onChange={e => setMinPurchases(e.target.value)} /></Field>
        <Field label={t(`${m}.minSpend`)}><input className="input" type="number" min={0} value={minSpend} onChange={e => setMinSpend(e.target.value)} /></Field>
      </FormGrid>
      <Field label={t(`${m}.status`)} group><Switch checked={active} onChange={setActive} label={active ? t(`${m}.activeCustomers`) : t(`${m}.inactive`)} /></Field>
      {voucher && <Note>{t(`${m}.voucherNote`)}</Note>}
    </FormModal>
  );
}
