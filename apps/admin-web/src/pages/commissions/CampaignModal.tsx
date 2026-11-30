import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { campaignsApi, operationsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { Field, FormGrid, FormModal, Note } from '../../components/ui';
import { doualaDate } from '../../utils/format';

interface TierRow { threshold: string; bonus: string }

/** Sets up a campaign: its days, who it reaches, and the tiers (sales reached, bonus paid). */
export function CampaignModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const locations = useLoad(() => operationsApi.all(), []);
  const [f, setF] = useState({ name: '', description: '', startsOn: doualaDate(), endsOn: doualaDate(30), operationId: '' });
  const [tiers, setTiers] = useState<TierRow[]>([{ threshold: '', bonus: '' }]);
  const { busy, error, run } = useAction();
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }));
  const setTier = (i: number, k: keyof TierRow, v: string) => setTiers(rows => rows.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const m = 'commissions.campaigns.modal';

  async function submit() {
    const body = { ...f, operationId: f.operationId || null, tiers: tiers.map(x => ({ thresholdXaf: Number(x.threshold), bonusXaf: Number(x.bonus) })) };
    if (await run(() => campaignsApi.create(body), t(`${m}.created`))) onDone();
  }

  return (
    <FormModal title={t(`${m}.title`)} submitLabel={t(`${m}.submit`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t(`${m}.name`)} required><input className="input" value={f.name} onChange={e => set('name', e.target.value)} required maxLength={100} placeholder={t(`${m}.namePlaceholder`)} /></Field>
      <Field label={t(`${m}.description`)}><input className="input" value={f.description} onChange={e => set('description', e.target.value)} maxLength={500} /></Field>
      <FormGrid>
        <Field label={t(`${m}.firstDay`)} required><input className="input" type="date" value={f.startsOn} onChange={e => set('startsOn', e.target.value)} required /></Field>
        <Field label={t(`${m}.lastDay`)} required><input className="input" type="date" value={f.endsOn} min={f.startsOn} onChange={e => set('endsOn', e.target.value)} required /></Field>
      </FormGrid>
      <Field label={t(`${m}.who`)} hint={t(`${m}.whoHint`)}>
        <select className="input" value={f.operationId} onChange={e => set('operationId', e.target.value)}>
          <option value="">{t(`${m}.allSellers`)}</option>{(locations.data ?? []).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </Field>
      <fieldset className="stack">
        <legend>{t(`${m}.tiers`)}</legend>
        {tiers.map((x, i) => (
          <FormGrid key={i}>
            <Field label={t(`${m}.tierLabel`, { n: i + 1 })} required><input className="input" type="number" min={1} value={x.threshold} onChange={e => setTier(i, 'threshold', e.target.value)} required /></Field>
            <Field label={t(`${m}.bonus`)} required>
              <div className="input-row">
                <input className="input" type="number" min={1} value={x.bonus} onChange={e => setTier(i, 'bonus', e.target.value)} required />
                {tiers.length > 1 && <button type="button" className="icon-btn danger" aria-label={t(`${m}.removeTier`, { n: i + 1 })} onClick={() => setTiers(rows => rows.filter((_, j) => j !== i))}><Trash2 size={15} /></button>}
              </div>
            </Field>
          </FormGrid>
        ))}
        {tiers.length < 10 && <button type="button" className="btn sm" onClick={() => setTiers(rows => [...rows, { threshold: '', bonus: '' }])}><Plus size={15} />{t(`${m}.addTier`)}</button>}
      </fieldset>
      <Note>{t(`${m}.note`)}</Note>
    </FormModal>
  );
}
