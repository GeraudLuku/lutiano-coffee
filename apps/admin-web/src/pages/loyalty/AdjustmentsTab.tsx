import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Plus, SlidersHorizontal, Users } from 'lucide-react';
import { loyaltyApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, FilterBar, LabelPill, Pager, Panel, StatCard, StatRow, TitleCell, ListState } from '../../components/ui';
import { dateTime, doualaDate, num } from '../../utils/format';
import { useLoyaltyLabels } from '../../i18n/shared';
import { AdjustModal } from './AdjustModal';

/** Design 8.4 Points Adjustments. */
export function AdjustmentsTab() {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.adjustments';
  const [from, setFrom] = useState(doualaDate(-29));
  const [to, setTo] = useState(doualaDate());
  const [reason, setReason] = useState('');
  const { data, items, summary, error, loading, reload, pager } = usePagedQuery((page, size) => loyaltyApi.adjustments({ reason, from, to, page, size }), [reason, from, to]);
  const [adding, setAdding] = useState(false);
  const typeMap: Record<'ADD' | 'DEDUCT', [string, string]> = { ADD: [t(`${m}.add`), 'green'], DEDUCT: [t(`${m}.deduct`), 'red'] };
  return (
    <>
      <StatRow>
        <StatCard tone="green" icon={<SlidersHorizontal size={20} />} value={num(summary?.adjustments ?? 0)} label={t(`${m}.totalAdjustments`)} />
        <StatCard tone="purple" icon={<ArrowUp size={20} />} value={L.signedPts(Number(summary?.added ?? 0))} label={t(`${m}.pointsAdded`)} />
        <StatCard tone="red" icon={<ArrowDown size={20} />} value={L.signedPts(Number(summary?.deducted ?? 0))} label={t(`${m}.pointsDeducted`)} />
        <StatCard tone="blue" icon={<Users size={20} />} value={num(summary?.members ?? 0)} label={t(`${m}.membersAffected`)} />
      </StatRow>
      <Panel title={t(`${m}.title`)} action={<button className="btn gold sm" onClick={() => setAdding(true)}><Plus size={15} />{t(`${m}.newAdjustment`)}</button>}>
        <FilterBar labelled>
          <label><span>{t(`${m}.from`)}</span><input className="input" type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
          <label><span>{t(`${m}.to`)}</span><input className="input" type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
          <label><span>{t(`${m}.reason`)}</span>
            <select className="input" value={reason} onChange={e => setReason(e.target.value)}>
              <option value="">{t(`${m}.allReasons`)}</option>{L.adjustmentReasons.map(k => <option key={k} value={k}>{L.adjustmentReason(k)}</option>)}
            </select>
          </label>
        </FilterBar>
        <ErrorNote error={error} retry={reload} />
        <ListState loading={loading} data={data} items={items} empty={{ title: t(`${m}.empty`) }}>
          <DataTable rows={items} rowKey={a => a.id} columns={[
            { header: t(`${m}.colDate`), cell: a => dateTime(a.created_at) },
            { header: t(`${m}.colMember`), cell: a => <Link className="link" to={`/loyalty/members/${a.customer_id}`}>{a.customer_name}</Link> },
            { header: t(`${m}.colType`), cell: a => <LabelPill map={typeMap} value={a.points > 0 ? 'ADD' : 'DEDUCT'} /> },
            { header: t(`${m}.colPoints`), align: 'right', cell: a => <b className={a.points < 0 ? 'warn' : 'ok'}>{L.signedPts(a.points)}</b> },
            { header: t(`${m}.colReason`), cell: a => <TitleCell title={L.adjustmentReason(a.reason)} sub={a.note ?? undefined} /> },
            { header: t(`${m}.colReference`), cell: a => a.reference },
            { header: t(`${m}.colBy`), cell: a => a.created_by_name },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {adding && <AdjustModal onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      <p className="muted small">{t(`${m}.footnote`)}</p>
    </>
  );
}
