import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Calculator, Check, HandCoins, Info, ListOrdered, RotateCcw } from 'lucide-react';
import { cashApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Facts, LabelPill, Loading, Note, PageHeader, Pager, Panel, ReasonModal, StatCard, StatRow, type ReasonText } from '../../components/ui';
import { dateTime, signedXaf, xaf } from '../../utils/format';
import { cashLabels } from '../../i18n/labels';
import { OutflowsTable, RemittancesTable } from './CashTables';
import { useCashActions } from './useCashActions';

type Prompt = ReasonText & { decision: 'ACCEPT' | 'RECOUNT' };
const SOURCE_LINK: Record<string, (id: string) => string> = { SALE: id => `/sales/${id}`, REFUND: id => `/sales/refunds/${id}` };

/** One shift's cash ledger, counts and custody, with the administrator's variance review. */
export function ShiftDetailPage() {
  const { t } = useTranslation();
  const L = cashLabels(t);
  const { id } = useParams();
  const { data: s, error, loading, reload } = useLoad(() => cashApi.shift(id!), [id]);
  const ledger = usePagedQuery((page, size) => cashApi.shiftLedger(id!, { page, size }), [id]);
  const actions = useCashActions(() => { reload(); ledger.reload(); });
  const review = useAction();
  const [prompt, setPrompt] = useState<Prompt | null>(null);

  if (loading && !s) return <Loading />;
  if (!s) return <ErrorNote error={error} retry={reload} />;
  const variance = s.counted_cash == null ? null : Number(s.counted_cash) - Number(s.expected_cash);
  const reviewable = actions.admin && s.review_status === 'PENDING_REVIEW';

  async function submitReview(note: string) {
    if (prompt && await review.run(() => cashApi.review(s!.id, prompt.decision, note),
      prompt.decision === 'ACCEPT' ? t('cash.shift.acceptedSaved') : t('cash.shift.recountSaved')) !== undefined) { setPrompt(null); reload(); }
  }

  return (
    <>
      <PageHeader title={t('cash.shift.title', { name: s.seller_name })} badge={s.status === 'OPEN' ? <LabelPill map={{ OPEN: [L.open, 'green'] }} value="OPEN" />
        : s.review_status ? <LabelPill map={L.review} value={s.review_status} /> : undefined}
        subtitle={`${t('cash.shift.opened', { date: dateTime(s.opened_at) })}${s.closed_at ? t('cash.shift.closedSuffix', { date: dateTime(s.closed_at) }) : ''}`}
        crumbs={[[t('nav.sales'), '/sales'], [t('cash.page.title'), '/sales/shifts'], [t('cash.shift.crumbShift')]]}
        actions={reviewable && <>
          <button className="btn" onClick={() => setPrompt({ decision: 'RECOUNT', title: t('cash.shift.recountTitle'), label: t('cash.shift.recountLabel'), confirm: t('cash.shift.requestRecount') })}>
            <RotateCcw size={16} />{t('cash.shift.requestRecount')}</button>
          <button className="btn gold" onClick={() => setPrompt({ decision: 'ACCEPT', title: t('cash.shift.acceptTitle'), label: t('cash.shift.acceptLabel'), confirm: t('cash.shift.acceptVariance') })}>
            <Check size={16} />{t('cash.shift.acceptVariance')}</button>
        </>} />
      {s.review_status === 'PENDING_REVIEW' && <Note tone="warn">
        {t('cash.shift.differs', { amount: signedXaf(variance ?? 0) })} {s.variance_reason ? t('cash.shift.sellerReason', { reason: s.variance_reason }) : ''}</Note>}
      {s.review_status === 'RECOUNT_REQUESTED' && <Note>{t('cash.shift.waitingRecount', { note: s.review_note ? t('cash.shift.recountNote', { note: s.review_note }) : '' })}</Note>}

      <StatRow five>
        <StatCard tone="blue" icon={<Calculator size={20} />} value={xaf(s.opening_float)} label={t('cash.shift.openingFloat')} />
        <StatCard tone="green" icon={<ListOrdered size={20} />} value={xaf(s.cash_sales_xaf ?? 0)} label={t('cash.shift.cashSalesCount', { count: Number(s.sale_count) })} />
        <StatCard tone="purple" icon={<ArrowUpRight size={20} />} value={xaf(Number(s.refunds_paid_xaf ?? 0) + Number(s.outflows_xaf ?? 0))} label={t('cash.shift.refundsOutflows')} />
        <StatCard tone="amber" icon={<HandCoins size={20} />} value={xaf(s.remitted_xaf ?? 0)} label={t('cash.shift.remitted')} />
        <StatCard tone="navy" icon={<Info size={20} />} value={xaf(s.expected_cash)} label={s.status === 'OPEN' ? t('cash.shift.expectedDrawer') : t('cash.shift.expectedClose')} />
      </StatRow>

      <div className="grid-2">
        <Panel title={t('cash.shift.reconciliation')} icon={<Calculator size={19} />}>
          <Facts items={[
            [t('cash.shift.openingFloat'), xaf(s.opening_float)], [t('cash.shift.plusSales'), xaf(s.cash_sales_xaf ?? 0)], [t('cash.shift.minusRefunds'), xaf(s.refunds_paid_xaf ?? 0)],
            [t('cash.shift.minusOutflows'), xaf(s.outflows_xaf ?? 0)], [t('cash.shift.minusRemittances'), xaf(s.remitted_xaf ?? 0)], [t('cash.shift.expectedCash'), <b>{xaf(s.expected_cash)}</b>],
            [t('cash.shift.countedCash'), s.counted_cash == null ? t('cash.shift.notCounted') : xaf(s.counted_cash)],
            [t('cash.shift.variance'), variance == null ? '—' : <span className={variance ? 'warn' : ''}>{signedXaf(variance)}</span>],
            ...(s.reviewed_at ? [[t('cash.shift.review'), `${s.reviewed_by_name ?? t('cash.shift.recount')} ${dateTime(s.reviewed_at)}${s.review_note ? ` · ${s.review_note}` : ''}`] as [string, string]] : []),
          ]} />
        </Panel>
        <Panel title={t('cash.shift.cashCounts', { count: s.counts.length })} icon={<ListOrdered size={19} />}>
          {s.counts.length === 0 ? <p className="muted">{t('cash.shift.countedAtClosing')}</p> : (
            <DataTable rows={s.counts} rowKey={c => c.id} columns={[
              { header: t('cash.shift.count'), cell: c => <b>{c.kind === 'INITIAL' ? t('cash.shift.atClosing') : t('cash.shift.recountRow')}</b> },
              { header: t('cash.shift.when'), cell: c => dateTime(c.created_at) },
              { header: t('cash.shift.counted'), align: 'right', cell: c => xaf(c.counted_xaf) },
              { header: t('cash.shift.variance'), align: 'right', cell: c => <span className={Number(c.variance_xaf) ? 'warn' : ''}>{signedXaf(Number(c.variance_xaf))}</span> },
              { header: t('cash.shift.reason'), cell: c => c.reason ?? '—' },
            ]} />
          )}
        </Panel>
      </div>

      <Panel title={t('cash.shift.ledger')} icon={<ListOrdered size={19} />}>
        <DataTable rows={ledger.items} rowKey={e => e.id} columns={[
          { header: t('cash.shift.number'), cell: e => e.seq },
          { header: t('cash.shift.when'), cell: e => dateTime(e.created_at) },
          { header: t('cash.shift.movement'), cell: e => <LabelPill map={L.entry} value={e.entry_type} /> },
          { header: t('cash.shift.source'), cell: e => (e.source_reference && e.source_type && SOURCE_LINK[e.source_type]
            ? <Link className="link" to={SOURCE_LINK[e.source_type](e.source_id!)}>{e.source_reference}</Link> : e.source_reference ?? e.note ?? '—') },
          { header: t('cash.shift.by'), cell: e => e.actor_name ?? '—' },
          { header: t('cash.shift.amount'), align: 'right', cell: e => <b className={Number(e.amount_xaf) < 0 ? 'warn' : ''}>{signedXaf(Number(e.amount_xaf))}</b> },
          { header: t('cash.shift.balance'), align: 'right', cell: e => xaf(e.balance_after_xaf) },
        ]} />
        <Pager {...ledger.pager} />
        <p className="muted small">{t('cash.shift.ledgerNote')}</p>
      </Panel>

      {s.outflows.length > 0 && <Panel title={t('cash.shift.outflowsTitle', { count: s.outflows.length })} icon={<ArrowUpRight size={19} />}><OutflowsTable rows={s.outflows} actions={actions.outflowActions} /></Panel>}
      {s.remittances.length > 0 && <Panel title={t('cash.shift.remittancesTitle', { count: s.remittances.length })} icon={<HandCoins size={19} />}><RemittancesTable rows={s.remittances} actions={actions.remittanceActions} /></Panel>}

      {actions.modals}
      {prompt && <ReasonModal prompt={prompt} busy={review.busy} error={review.error} onSubmit={submitReview} onClose={() => { setPrompt(null); review.setError(''); }} />}
    </>
  );
}
