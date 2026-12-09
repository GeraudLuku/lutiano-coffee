import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { productsApi, staffApi, targetsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { Field, FormGrid, FormModal, Note } from '../../components/ui';
import { useEarningsLabels } from '../../i18n/shared';
import { doualaDate } from '../../utils/format';
import type { SellerTarget, TargetInput } from '../../types/models';

const PERIODS: SellerTarget['period_type'][] = ['DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM'];

/** Sets a target for one seller over a day, a week (Monday–Sunday), a month or custom dates. */
export function TargetModal({ sellerId, onClose, onDone }: { sellerId?: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const E = useEarningsLabels();
  const m = 'targets.modal';
  const sellers = useLoad(() => (sellerId ? Promise.resolve([]) : staffApi.all().then(all => all.filter(s => s.role === 'SELLER' && s.active))), [sellerId]);
  const products = useLoad(() => productsApi.all('catalog'), []);
  const [f, setF] = useState<TargetInput>({ sellerId: sellerId ?? '', name: '', metric: 'VALUE', productId: null, periodType: 'MONTHLY',
    startsOn: doualaDate(), endsOn: null, targetValue: 0, bonusType: 'FIXED', bonusXaf: 0 });
  const set = <K extends keyof TargetInput>(k: K, v: TargetInput[K]) => setF(p => ({ ...p, [k]: v }));
  const { busy, error, run } = useAction();

  async function submit() {
    if (await run(() => targetsApi.create(f), t(`${m}.created`))) onDone();
  }

  return (
    <FormModal title={t(`${m}.title`)} submitLabel={t(`${m}.submit`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      {!sellerId && (
        <Field label={t(`${m}.seller`)} required>
          <select className="input" value={f.sellerId} onChange={e => set('sellerId', e.target.value)} required>
            <option value="">{t(`${m}.chooseSeller`)}</option>{(sellers.data ?? []).map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </Field>
      )}
      <Field label={t(`${m}.name`)} required><input className="input" value={f.name} onChange={e => set('name', e.target.value)} required maxLength={100} placeholder={t(`${m}.namePlaceholder`)} /></Field>
      <FormGrid>
        <Field label={t(`${m}.measure`)} required>
          <select className="input" value={f.metric} onChange={e => set('metric', e.target.value as TargetInput['metric'])}>
            <option value="VALUE">{t(`${m}.measureValue`)}</option><option value="QUANTITY">{t(`${m}.measureQuantity`)}</option>
          </select>
        </Field>
        <Field label={t(`${m}.product`)} hint={t(`${m}.productHint`)}>
          <select className="input" value={f.productId ?? ''} onChange={e => set('productId', e.target.value || null)}>
            <option value="">{t(`${m}.allProducts`)}</option>{(products.data ?? []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label={t(`${m}.period`)} required>
          <select className="input" value={f.periodType} onChange={e => set('periodType', e.target.value as SellerTarget['period_type'])}>
            {PERIODS.map(k => <option key={k} value={k}>{E.periodType(k)}</option>)}
          </select>
        </Field>
        <Field label={f.periodType === 'CUSTOM' ? t(`${m}.from`) : t(`${m}.startingIn`)} required
          hint={f.periodType === 'WEEKLY' ? t(`${m}.weekHint`) : f.periodType === 'MONTHLY' ? t(`${m}.monthHint`) : undefined}>
          <input className="input" type="date" value={f.startsOn} onChange={e => set('startsOn', e.target.value)} required />
        </Field>
        {f.periodType === 'CUSTOM' && (
          <Field label={t(`${m}.to`)} required><input className="input" type="date" value={f.endsOn ?? ''} min={f.startsOn} onChange={e => set('endsOn', e.target.value)} required /></Field>
        )}
        <Field label={f.metric === 'VALUE' ? t(`${m}.amountLabel`) : t(`${m}.unitsLabel`)} required>
          <input className="input" type="number" min={1} value={f.targetValue || ''} onChange={e => set('targetValue', Number(e.target.value))} required />
        </Field>
        <Field label={t(`${m}.bonusType`)} required>
          <select className="input" value={f.bonusType} onChange={e => set('bonusType', e.target.value as TargetInput['bonusType'])}>
            <option value="FIXED">{t(`${m}.fixed`)}</option><option value="PER_UNIT">{t(`${m}.perUnit`)}</option>
          </select>
        </Field>
        <Field label={f.bonusType === 'FIXED' ? t(`${m}.bonusFixed`) : t(`${m}.bonusPerUnit`)} required>
          <input className="input" type="number" min={0} value={f.bonusXaf || ''} onChange={e => set('bonusXaf', Number(e.target.value))} required />
        </Field>
      </FormGrid>
      <Note>{t(`${m}.note`)}</Note>
    </FormModal>
  );
}
