import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ClipboardList, Save, Send, X } from 'lucide-react';
import { inventoryApi, stocktakesApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { DataTable, ErrorNote, Facts, Loading, Note, PageHeader, Panel, StatCard, StatRow, TitleCell, ReasonModal } from '../../components/ui';
import { ProductThumb } from '../../components/domain';
import { dateTime, num } from '../../utils/format';
import type { StocktakeDetail } from '../../types/models';
import { Delta, StocktakeStatusPill } from './InventoryBadges';
import type { ReasonPrompt } from './useInventoryActions';

/** Count entry and approval for one stocktake. */
export function StocktakePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const { session } = useAuth();
  const { data, error, loading, reload } = useLoad(() => stocktakesApi.get(id!), [id]);
  const policy = useLoad(() => inventoryApi.approvals(), []);
  const [st, setSt] = useState<StocktakeDetail | null>(null);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [prompt, setPrompt] = useState<ReasonPrompt | null>(null);
  const action = useAction();

  useEffect(() => { if (data) adopt(data); }, [data]);
  function adopt(d: StocktakeDetail) {
    setSt(d);
    setCounts(Object.fromEntries(d.lines.map(l => [l.product_id, l.counted_quantity == null ? '' : String(l.counted_quantity)])));
  }

  const dirty = useMemo(() => !!st && st.lines.some(l => (l.counted_quantity == null ? '' : String(l.counted_quantity)) !== (counts[l.product_id] ?? '')), [st, counts]);
  if (loading && !st) return <Loading />;
  if (!st) return <ErrorNote error={error} retry={reload} />;

  const counting = st.status === 'COUNTING', submitted = st.status === 'SUBMITTED';
  const mine = (policy.data?.secondApproverRequired ?? true) && st.submitted_by === session!.user.id;
  const counted = st.lines.filter(l => (counts[l.product_id] ?? '') !== '').length;
  const diffOf = (expected: number, value: string) => (value === '' ? null : Number(value) - expected);
  const differences = st.lines.filter(l => { const d = diffOf(l.expected_quantity, counts[l.product_id] ?? ''); return d != null && d !== 0; }).length;

  async function save() {
    const body = st!.lines.map(l => ({ productId: l.product_id, countedQuantity: counts[l.product_id] === '' ? null : Number(counts[l.product_id]) }));
    const updated = await action.run(() => stocktakesApi.saveCounts(st!.id, body), t('inventory.stocktake.countsSaved'));
    if (updated) adopt(updated);
    return updated;
  }
  async function submit() {
    if (dirty && !(await save())) return;
    const updated = await action.run(() => stocktakesApi.submit(st!.id), t('inventory.stocktake.submitted'));
    if (updated) adopt(updated);
  }
  async function approve() {
    const updated = await action.run(() => stocktakesApi.approve(st!.id), t('inventory.stocktake.approved'));
    if (updated) adopt(updated);
  }
  async function submitPrompt(note: string) {
    if (!prompt) return;
    const updated = await action.run(() => prompt.run(note) as Promise<StocktakeDetail>, prompt.success);
    if (updated) { adopt(updated); setPrompt(null); }
  }

  return (
    <>
      <PageHeader title={t('inventory.stocktake.title', { name: st.location_name })} badge={<StocktakeStatusPill status={st.status} />}
        subtitle={`${t('inventory.stocktake.subtitle', { date: dateTime(st.created_at), name: st.created_by_name ?? t('inventory.stocktake.unknown') })}${st.note ? ` · ${st.note}` : ''}`}
        crumbs={[[t('inventory.stocktake.crumbInventory'), '/inventory?tab=stocktakes'], [t('inventory.stocktake.crumbCount')]]}
        actions={<>
          {counting && <button className="btn" disabled={!dirty || action.busy} onClick={save}><Save size={16} />{t('inventory.stocktake.saveCounts')}</button>}
          {counting && <button className="btn gold" disabled={action.busy || counted < st.lines.length} onClick={submit}><Send size={16} />{t('inventory.stocktake.submit')}</button>}
          {submitted && <button className="btn" disabled={action.busy} onClick={() => setPrompt({ title: t('inventory.stocktake.sendBackTitle'), label: t('inventory.stocktake.recountLabel'), confirm: t('inventory.stocktake.sendBack'), run: n => stocktakesApi.reject(st.id, n), success: t('inventory.stocktake.sentBack') })}><X size={16} />{t('inventory.stocktake.reject')}</button>}
          {submitted && <button className="btn gold" disabled={action.busy || mine} title={mine ? t('inventory.actions.selfHint') : undefined} onClick={approve}><Check size={16} />{t('inventory.stocktake.approveAndPost')}</button>}
          {(counting || submitted) && <button className="btn danger" disabled={action.busy} onClick={() => setPrompt({ title: t('inventory.stocktake.cancelTitle'), label: t('inventory.stocktake.cancelLabel'), confirm: t('inventory.stocktake.cancelConfirm'), danger: true, run: n => stocktakesApi.cancel(st.id, n), success: t('inventory.stocktake.cancelled') })}>{t('inventory.stocktake.cancelCount')}</button>}
        </>} />
      <ErrorNote error={prompt ? undefined : action.error} />
      {counting && st.decision_note && <Note tone="warn">{t('inventory.stocktake.sentBackBy', { name: st.decided_by_name, note: st.decision_note })}</Note>}
      {submitted && mine && <Note>{t('inventory.stocktake.youSubmitted')}</Note>}
      <StatRow>
        <StatCard tone="blue" icon={<ClipboardList size={20} />} value={`${num(counted)} / ${num(st.lines.length)}`} label={t('inventory.stocktake.productsCounted')} />
        <StatCard tone={differences ? 'red' : 'green'} icon={<ClipboardList size={20} />} value={num(differences)} label={t('inventory.stocktake.withDifference')} />
        <StatCard tone="purple" icon={<ClipboardList size={20} />} value={st.submitted_by_name ?? '—'} label={t('inventory.stocktake.submittedBy')} />
        <StatCard tone="amber" icon={<ClipboardList size={20} />} value={st.decided_by_name && st.status === 'APPROVED' ? st.decided_by_name : '—'} label={t('inventory.stocktake.approvedBy')} />
      </StatRow>
      <Panel title={t('inventory.stocktake.sheet')} icon={<ClipboardList size={19} />}
        action={counting && <span className="muted small">{t('inventory.stocktake.sheetHint')}</span>}>
        <DataTable rows={st.lines} rowKey={l => l.product_id} columns={[
          { header: t('inventory.stocktake.product'), cell: l => <TitleCell lead={<ProductThumb url={l.image_url} size={36} />} title={l.product_name} sub={`${l.sku} · ${l.category}`} /> },
          { header: t('inventory.stocktake.expected'), align: 'right', cell: l => num(l.expected_quantity) },
          { header: t('inventory.stocktake.counted'), align: 'right', cell: l => counting
            ? <input className="input count-input" type="number" min={0} step={1} inputMode="numeric" aria-label={t('inventory.stocktake.ariaCounted', { name: l.product_name })}
                value={counts[l.product_id] ?? ''} onChange={e => setCounts(c => ({ ...c, [l.product_id]: e.target.value }))} />
            : (l.counted_quantity == null ? '—' : num(l.counted_quantity)) },
          { header: t('inventory.stocktake.difference'), align: 'right', cell: l => { const d = diffOf(l.expected_quantity, counts[l.product_id] ?? ''); return d == null ? '—' : <Delta value={d} />; } },
        ]} />
      </Panel>
      {!counting && !submitted && (
        <Panel title={t('inventory.stocktake.outcome')}>
          <Facts items={[[t('inventory.stocktake.status'), <StocktakeStatusPill status={st.status} />], [t('inventory.stocktake.decidedBy'), st.decided_by_name ?? '—'], [t('inventory.stocktake.decidedAt'), dateTime(st.decided_at)], [t('inventory.stocktake.note'), st.decision_note ?? '—']]} />
          <div className="form-actions"><button className="btn" onClick={() => nav('/inventory?tab=stocktakes')}>{t('inventory.stocktake.backToCounts')}</button></div>
        </Panel>
      )}
      {prompt && <ReasonModal prompt={prompt} busy={action.busy} error={action.error} onSubmit={submitPrompt} onClose={() => { setPrompt(null); action.setError(''); }} />}
    </>
  );
}
