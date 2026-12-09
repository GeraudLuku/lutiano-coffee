import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { loyaltyApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Field, FormGrid, FormModal, LabelPill, Loading, Pager, Panel, Switch } from '../../components/ui';
import { num, xaf } from '../../utils/format';
import type { LoyaltyTier } from '../../types/models';
import { TierBadge } from './TierBadge';

/** Design 8.4 Loyalty Tiers: qualification by spend over the last 12 months; the multiplier applies to base points. */
export function TiersTab() {
  const { t } = useTranslation();
  const m = 'loyalty.tiers';
  // every tier is needed for the qualification ranges and the member shares; the table shows one page at a time
  const all = useLoad(() => loyaltyApi.tiersAll(), []);
  const { items, pager, data, error, loading, reload } = usePagedQuery((page, size) => loyaltyApi.tiers({ page, size }), []);
  const every = all.data ?? [];
  const [editing, setEditing] = useState<LoyaltyTier | null>(null);
  const total = every.reduce((s, x) => s + Number(x.members), 0);
  const next = (i: number) => every[i + 1]?.min_annual_spend_xaf;
  return (
    <Panel title={t(`${m}.title`)}>
      <ErrorNote error={error} retry={reload} />
      {loading && !data ? <Loading /> : (
        <DataTable rows={items} rowKey={x => x.code} columns={[
          { header: t(`${m}.colTier`), cell: x => <TierBadge name={x.name} color={x.color} /> },
          { header: t(`${m}.colQualification`), cell: x => { const i = every.findIndex(a => a.code === x.code); return next(i) ? t(`${m}.range`, { from: xaf(x.min_annual_spend_xaf), to: xaf(Number(next(i)) - 1) }) : t(`${m}.atLeast`, { amount: xaf(x.min_annual_spend_xaf) }); } },
          { header: t(`${m}.colMultiplier`), cell: x => <b>{(x.multiplier_pct / 100).toFixed(2).replace(/0$/, '')}×</b> },
          { header: t(`${m}.colBenefits`), cell: x => <span className="muted small">{x.benefits ?? '—'}</span> },
          { header: t(`${m}.colMembers`), align: 'right', cell: x => `${num(x.members)}${total ? ` (${Math.round((Number(x.members) / total) * 100)}%)` : ''}` },
          { header: t(`${m}.colStatus`), cell: x => <LabelPill map={{ Y: [t(`${m}.active`), 'green'], N: [t(`${m}.inactive`), 'grey'] }} value={x.active ? 'Y' : 'N'} /> },
          { header: '', cell: x => <button className="icon-btn" aria-label={t(`${m}.editAria`, { name: x.name })} onClick={() => setEditing(x)}><Pencil size={15} /></button> },
        ]} />
      )}
      <Pager {...pager} />
      <p className="muted small">{t(`${m}.footnote`)}</p>
      {editing && <TierModal tier={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); all.reload(); }} />}
    </Panel>
  );
}

function TierModal({ tier, onClose, onDone }: { tier: LoyaltyTier; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const m = 'loyalty.tiers';
  const [name, setName] = useState(tier.name);
  const [color, setColor] = useState(tier.color);
  const [minSpend, setMinSpend] = useState(String(tier.min_annual_spend_xaf));
  const [multiplier, setMultiplier] = useState(String(tier.multiplier_pct / 100));
  const [benefits, setBenefits] = useState(tier.benefits ?? '');
  const [active, setActive] = useState(tier.active);
  const { busy, error, run } = useAction();
  const entry = tier.code === 'BRONZE';
  async function submit() {
    const ok = await run(() => loyaltyApi.updateTier(tier.code, { name, color, minAnnualSpendXaf: Number(minSpend), multiplierPct: Math.round(Number(multiplier) * 100), benefits, active }), t(`${m}.saved`));
    if (ok) onDone();
  }
  return (
    <FormModal title={t(`${m}.modalTitle`, { name: tier.name })} submitLabel={t(`${m}.saveChanges`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <FormGrid>
        <Field label={t(`${m}.name`)} required><input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={40} /></Field>
        <Field label={t(`${m}.colour`)}><input className="input" type="color" value={color} onChange={e => setColor(e.target.value)} /></Field>
        <Field label={t(`${m}.qualifying`)} required hint={entry ? t(`${m}.entryHint`) : undefined}>
          <input className="input" type="number" min={0} value={minSpend} onChange={e => setMinSpend(e.target.value)} disabled={entry} required />
        </Field>
        <Field label={t(`${m}.multiplierLabel`)} required hint={t(`${m}.multiplierHint`)}><input className="input" type="number" min={1} max={10} step={0.05} value={multiplier} onChange={e => setMultiplier(e.target.value)} required /></Field>
      </FormGrid>
      <Field label={t(`${m}.benefits`)}><textarea className="input" rows={2} value={benefits} onChange={e => setBenefits(e.target.value)} maxLength={500} /></Field>
      {!entry && <Field label={t(`${m}.status`)} group><Switch checked={active} onChange={setActive} label={active ? t(`${m}.activeOption`) : t(`${m}.inactiveOption`)} /></Field>}
    </FormModal>
  );
}
