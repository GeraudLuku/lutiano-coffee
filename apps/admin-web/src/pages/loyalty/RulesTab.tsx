import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Info, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { loyaltyApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ConfirmDialog, DataTable, ErrorNote, LabelPill, Pager, Panel, TitleCell, ListState } from '../../components/ui';
import { date, num, xaf } from '../../utils/format';
import { useLoyaltyLabels } from '../../i18n/shared';
import type { EarningRule } from '../../types/models';
import { RuleModal } from './RuleModal';

type RuleStatus = 'INACTIVE' | 'SCHEDULED' | 'ENDED' | 'ACTIVE';

const status = (r: EarningRule): RuleStatus => {
  const today = new Date().toISOString().slice(0, 10);
  if (!r.active) return 'INACTIVE';
  if (r.starts_on && r.starts_on.slice(0, 10) > today) return 'SCHEDULED';
  if (r.ends_on && r.ends_on.slice(0, 10) < today) return 'ENDED';
  return 'ACTIVE';
};

/** Design 8.2: default rule from the settings, specific rules, and the order they apply in. */
export function RulesTab({ onEditDefault }: { onEditDefault: () => void }) {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.rules';
  const { items, pager, data, error, loading, reload } = usePagedQuery((page, size) => loyaltyApi.rules({ page, size }), []);
  const settings = useLoad(() => loyaltyApi.settings(), []);
  const [editing, setEditing] = useState<EarningRule | 'new' | null>(null);
  const [deleting, setDeleting] = useState<EarningRule | null>(null);
  const action = useAction();
  const s = settings.data;
  const statusMap: Record<RuleStatus, [string, string]> = {
    ACTIVE: [t(`${m}.statusLabel.ACTIVE`), 'green'], SCHEDULED: [t(`${m}.statusLabel.SCHEDULED`), 'purple'],
    ENDED: [t(`${m}.statusLabel.ENDED`), 'grey'], INACTIVE: [t(`${m}.statusLabel.INACTIVE`), 'red'],
  };

  const appliesTo = (r: EarningRule) => (r.scope === 'ALL' ? t(`${m}.appliesAll`) : r.scope === 'CATEGORY' ? t(`${m}.appliesCategory`, { name: r.category }) : t(`${m}.appliesProduct`, { name: r.product_name }));
  const valueOf = (r: EarningRule) => (r.method === 'RATE' ? t(`${m}.valueRate`, { points: num(r.points), amount: xaf(r.amount_xaf) })
    : r.method === 'MULTIPLIER' ? t(`${m}.valueMultiplier`, { multiplier: (Number(r.multiplier_pct) / 100).toFixed(2).replace(/\.?0+$/, '') })
    : r.method === 'PER_UNIT' ? t(`${m}.valuePerUnit`, { points: num(r.points) }) : t(`${m}.valueOnce`, { points: num(r.points) }));

  return (
    <>
      <div className="grid-form wide-left">
        <section className="panel rule-default">
          <Target size={26} aria-hidden="true" />
          <div>
            <h3>{t(`${m}.defaultTitle`)}</h3>
            <p className="muted">{t(`${m}.defaultNote`)}</p>
            <p className="rule-rate">{s ? t(`${m}.rate`, { points: num(s.base_points), amount: num(s.base_amount_xaf) }) : '…'} {s && <LabelPill map={{ Y: [t(`${m}.active`), 'green'], N: [t(`${m}.paused`), 'amber'] }} value={s.program_active ? 'Y' : 'N'} />}</p>
          </div>
          <button className="btn sm" onClick={onEditDefault}><Pencil size={14} />{t(`${m}.edit`)}</button>
        </section>
        <Panel title={t(`${m}.howTitle`)} icon={<Info size={19} />}>
          <ol className="muted small rule-order">
            <li>{t(`${m}.how1`)}</li>
            <li>{t(`${m}.how2`)}</li>
            <li>{t(`${m}.how3`)}</li>
            <li>{t(`${m}.how4`)}</li>
          </ol>
        </Panel>
      </div>
      <Panel title={t(`${m}.specificTitle`)} action={<button className="btn gold sm" onClick={() => setEditing('new')}><Plus size={15} />{t(`${m}.add`)}</button>}>
        <ErrorNote error={error || action.error} retry={reload} />
        <ListState loading={loading} data={data} items={items} empty={{ title: t(`${m}.emptyTitle`) }}>
          <DataTable rows={items} rowKey={r => r.id} columns={[
            { header: t(`${m}.colName`), cell: r => <b>{r.name}</b> },
            { header: t(`${m}.colApplies`), cell: r => appliesTo(r) },
            { header: t(`${m}.colMethod`), cell: r => L.ruleMethod(r.method)[0] },
            { header: t(`${m}.colValue`), cell: r => valueOf(r) },
            { header: t(`${m}.colPeriod`), cell: r => (r.starts_on || r.ends_on ? <TitleCell title={`${r.starts_on ? date(r.starts_on) : '…'} – ${r.ends_on ? date(r.ends_on) : '…'}`} /> : t(`${m}.always`)) },
            { header: t(`${m}.colStatus`), cell: r => <LabelPill map={statusMap} value={status(r)} /> },
            { header: '', cell: r => (
              <div className="row-actions">
                <button className="icon-btn" aria-label={t(`${m}.editAria`, { name: r.name })} onClick={() => setEditing(r)}><Pencil size={15} /></button>
                <button className="icon-btn danger" aria-label={t(`${m}.deleteAria`, { name: r.name })} onClick={() => setDeleting(r)}><Trash2 size={15} /></button>
              </div>
            ) },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {editing && <RuleModal rule={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
      {deleting && (
        <ConfirmDialog title={t(`${m}.deleteTitle`, { name: deleting.name })} confirmLabel={t(`${m}.deleteConfirm`)} danger busy={action.busy} onClose={() => setDeleting(null)}
          onConfirm={async () => { if (await action.run(() => loyaltyApi.deleteRule(deleting.id), t(`${m}.deleted`)) !== undefined) { setDeleting(null); reload(); } }}>
          <p>{t(`${m}.deleteBody`)}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
