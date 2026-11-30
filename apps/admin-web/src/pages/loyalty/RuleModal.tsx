import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loyaltyApi, productsApi, categoriesApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ChoiceTiles, Field, FormGrid, FormModal, Switch } from '../../components/ui';
import { useLoyaltyLabels } from '../../i18n/shared';
import type { EarningRule, RuleMethod, RuleScope } from '../../types/models';

const METHODS: RuleMethod[] = ['RATE', 'PER_UNIT', 'MULTIPLIER', 'FIRST_PURCHASE'];

export function RuleModal({ rule, onClose, onDone }: { rule?: EarningRule; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.ruleModal';
  const products = useLoad(() => productsApi.all('catalog'), []);
  const categories = useLoad(() => categoriesApi.list(), []);
  const [name, setName] = useState(rule?.name ?? '');
  const [method, setMethod] = useState<RuleMethod>(rule?.method ?? 'RATE');
  const [scope, setScope] = useState<RuleScope>(rule?.scope ?? 'CATEGORY');
  const [productId, setProductId] = useState(rule?.product_id ?? '');
  const [category, setCategory] = useState(rule?.category ?? '');
  const [points, setPoints] = useState(String(rule?.points ?? ''));
  const [amount, setAmount] = useState(String(rule?.amount_xaf ?? 1000));
  const [multiplier, setMultiplier] = useState(String(rule?.multiplier_pct ? rule.multiplier_pct / 100 : 2));
  const [startsOn, setStartsOn] = useState(rule?.starts_on?.slice(0, 10) ?? '');
  const [endsOn, setEndsOn] = useState(rule?.ends_on?.slice(0, 10) ?? '');
  const [active, setActive] = useState(rule?.active ?? true);
  const { busy, error, run } = useAction();
  const scopes: RuleScope[] = method === 'FIRST_PURCHASE' ? ['ALL'] : method === 'MULTIPLIER' ? ['ALL', 'CATEGORY', 'PRODUCT'] : ['CATEGORY', 'PRODUCT'];
  const effectiveScope = scopes.includes(scope) ? scope : scopes[0];
  const scopeLabel: Record<RuleScope, string> = { ALL: t(`${m}.allProducts`), CATEGORY: t(`${m}.aCategory`), PRODUCT: t(`${m}.aProduct`) };

  async function submit() {
    const body = {
      name, method, scope: effectiveScope, productId: effectiveScope === 'PRODUCT' ? productId : null, category: effectiveScope === 'CATEGORY' ? category : null,
      points: Number(points) || 0, amountXaf: method === 'RATE' ? Number(amount) : null,
      multiplierPct: method === 'MULTIPLIER' ? Math.round(Number(multiplier) * 100) : null, startsOn: startsOn || null, endsOn: endsOn || null, active,
    };
    const ok = await run(() => (rule ? loyaltyApi.updateRule(rule.id, body) : loyaltyApi.createRule(body)), t(rule ? `${m}.updated` : `${m}.added`));
    if (ok) onDone();
  }

  return (
    <FormModal title={t(rule ? `${m}.editTitle` : `${m}.addTitle`)} submitLabel={t(rule ? `${m}.save` : `${m}.add`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t(`${m}.name`)} required><input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={100} placeholder={t(`${m}.namePlaceholder`)} /></Field>
      <Field label={t(`${m}.method`)} required group>
        <ChoiceTiles name="method" value={method} onChange={setMethod}
          options={METHODS.map(k => ({ value: k, label: L.ruleMethod(k)[0], description: L.ruleMethod(k)[1] }))} />
      </Field>
      {method !== 'FIRST_PURCHASE' && (
        <FormGrid>
          <Field label={t(`${m}.appliesTo`)} required>
            <select className="input" value={effectiveScope} onChange={e => setScope(e.target.value as RuleScope)}>
              {scopes.map(s => <option key={s} value={s}>{scopeLabel[s]}</option>)}
            </select>
          </Field>
          {effectiveScope === 'CATEGORY' && (
            <Field label={t(`${m}.category`)} required>
              <select className="input" value={category} onChange={e => setCategory(e.target.value)} required>
                <option value="">{t(`${m}.choose`)}</option>{(categories.data ?? []).map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </Field>
          )}
          {effectiveScope === 'PRODUCT' && (
            <Field label={t(`${m}.product`)} required>
              <select className="input" value={productId} onChange={e => setProductId(e.target.value)} required>
                <option value="">{t(`${m}.choose`)}</option>{(products.data ?? []).filter(p => p.kind !== 'VARIANT').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          )}
        </FormGrid>
      )}
      <FormGrid>
        {method === 'RATE' && <>
          <Field label={t(`${m}.points`)} required><input className="input" type="number" min={1} value={points} onChange={e => setPoints(e.target.value)} required /></Field>
          <Field label={t(`${m}.perAmount`)} required><input className="input" type="number" min={1} value={amount} onChange={e => setAmount(e.target.value)} required /></Field>
        </>}
        {(method === 'PER_UNIT' || method === 'FIRST_PURCHASE') && (
          <Field label={t(method === 'PER_UNIT' ? `${m}.pointsPerUnit` : `${m}.bonusPoints`)} required><input className="input" type="number" min={1} value={points} onChange={e => setPoints(e.target.value)} required /></Field>
        )}
        {method === 'MULTIPLIER' && (
          <Field label={t(`${m}.multiplier`)} required hint={t(`${m}.multiplierHint`)}><input className="input" type="number" min={1.01} step={0.05} value={multiplier} onChange={e => setMultiplier(e.target.value)} required /></Field>
        )}
      </FormGrid>
      <FormGrid>
        <Field label={t(`${m}.startsOn`)} hint={t(`${m}.startsHint`)}><input className="input" type="date" value={startsOn} onChange={e => setStartsOn(e.target.value)} /></Field>
        <Field label={t(`${m}.endsOn`)}><input className="input" type="date" value={endsOn} min={startsOn || undefined} onChange={e => setEndsOn(e.target.value)} /></Field>
      </FormGrid>
      <Field label={t(`${m}.status`)} group><Switch checked={active} onChange={setActive} label={active ? t(`${m}.active`) : t(`${m}.inactive`)} /></Field>
    </FormModal>
  );
}
