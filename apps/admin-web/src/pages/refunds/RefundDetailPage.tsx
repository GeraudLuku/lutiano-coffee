import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ban, Banknote, Boxes, Check, FileText, History, Info, Paperclip, Receipt, Upload, X } from 'lucide-react';
import { refundsApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Facts, Loading, Note, PageHeader, Panel, ReasonModal, type ReasonText } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { saveFile } from '../../utils/files';
import { inventoryLabels, refundLabels } from '../../i18n/labels';

/** Timeline dot colour per refund event (styling only; the labels are translated). */
const EVENT_DOT: Record<string, string> = {
  REQUESTED: 'dot-gold', APPROVED: 'dot-blue', REJECTED: '', CANCELLED: '', PAID: 'dot-green', RECIPIENT_ACKNOWLEDGED: 'dot-green',
  EVIDENCE_ADDED: 'dot-purple', STOCK_RETURN_REQUESTED: 'dot-purple',
};
import type { RefundDetail } from '../../types/models';
import { PayRefundModal } from './PayRefundModal';
import { RefundStatusPill } from './RefundStatusPill';
import { StockReturnModal } from './StockReturnModal';

type Prompt = ReasonText & { run: (note: string) => Promise<unknown>; success: string };

/** A08 refund detail: request → approval → cash payment, with evidence, returned stock and history. */
export function RefundDetailPage() {
  const { t } = useTranslation();
  const L = refundLabels(t);
  const { id } = useParams();
  const { session } = useAuth();
  const { data: r, error, loading, reload } = useLoad(() => refundsApi.get(id!), [id]);
  const settings = useLoad(() => refundsApi.settings(), []);
  const action = useAction();
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [modal, setModal] = useState<'' | 'pay' | 'stock'>('');

  if (loading && !r) return <Loading />;
  if (!r) return <ErrorNote error={error} retry={reload} />;
  const secondApprover = settings.data?.secondApprover ?? true;
  const ownRequest = r.requested_by === session!.user.id;
  const mustOther = secondApprover && ownRequest;
  const decidable = r.status === 'REQUESTED', unpaid = r.status === 'APPROVED';
  const canReturn = (r.status === 'APPROVED' || r.status === 'PAID') && r.returnable.some(p => p.tracked && p.returnable > 0);

  async function submitPrompt(note: string) {
    if (prompt && await action.run(() => prompt.run(note), prompt.success) !== undefined) { setPrompt(null); reload(); }
  }
  const close = () => { setModal(''); setPrompt(null); action.setError(''); };
  const done = () => { setModal(''); reload(); };
  const eventLabel = (code: string) => L.event(code);
  const yesNo = (v: boolean) => (v ? t('refunds.detail.yes') : t('refunds.detail.no'));

  return (
    <>
      <PageHeader title={r.reference} badge={<RefundStatusPill status={r.status} />}
        subtitle={t('refunds.detail.requestedBy', { date: dateTime(r.requested_at), name: r.requested_by_name })}
        crumbs={[[t('sales.list.title'), '/sales'], [t('refunds.list.title'), '/sales/refunds'], [r.reference]]}
        actions={<>
          {decidable && <>
            <button className="btn" disabled={mustOther} title={mustOther ? t('refunds.detail.mustDecideReject') : undefined}
              onClick={() => setPrompt({ title: t('refunds.detail.rejectTitle'), label: t('refunds.detail.rejectLabel'), confirm: t('refunds.detail.rejectConfirm'),
                success: t('refunds.detail.rejectedSaved'), run: n => refundsApi.reject(r.id, n) })}>
              <X size={16} />{t('refunds.detail.reject')}</button>
            <button className="btn gold" disabled={mustOther} title={mustOther ? t('refunds.detail.mustApprove') : undefined}
              onClick={() => setPrompt({ title: t('refunds.detail.approveTitle'), label: t('refunds.detail.noteOptional'), confirm: t('refunds.detail.approveConfirm'),
                required: false, success: t('refunds.detail.approvedSaved'), run: n => refundsApi.approve(r.id, n || undefined) })}>
              <Check size={16} />{t('refunds.detail.approve')}</button>
          </>}
          {unpaid && <button className="btn gold" onClick={() => setModal('pay')}><Banknote size={16} />{t('refunds.detail.recordCash')}</button>}
          {canReturn && <button className="btn" onClick={() => setModal('stock')}><Boxes size={16} />{t('refunds.detail.recordStock')}</button>}
          {(decidable || unpaid) && (
            <button className="btn danger" onClick={() => setPrompt({ title: t('refunds.detail.cancelTitle'), label: t('refunds.detail.cancelLabel'), confirm: t('refunds.detail.cancelConfirm'),
              success: t('refunds.detail.cancelledSaved'), run: n => refundsApi.cancel(r.id, n) })}>
              <Ban size={16} />{t('refunds.detail.cancel')}</button>
          )}
        </>} />
      <ErrorNote error={action.error && !prompt ? action.error : ''} />
      {decidable && mustOther && <Note>{t('refunds.detail.mustOtherNote')}</Note>}
      {unpaid && <Note tone="warn">{t('refunds.detail.unpaidNote')}</Note>}

      <div className="grid-2">
        <Panel title={t('refunds.detail.refundInfo')} icon={<Info size={19} />}>
          <Facts items={[
            [t('refunds.detail.amount'), <b>{xaf(r.amount_xaf)}</b>],
            [t('refunds.detail.type'), r.refund_type === 'FULL' ? t('refunds.detail.fullRefund') : t('refunds.detail.partialRefund')],
            [t('refunds.detail.reason'), L.reason(r.reason)], [t('refunds.detail.note'), r.note ?? '—'],
            [t('refunds.detail.customer'), r.customer_name ? `${r.customer_name}${r.customer_phone ? ` · ${r.customer_phone}` : ''}` : r.customer_phone ?? t('refunds.detail.anonymous')],
            [t('refunds.detail.requested'), t('refunds.detail.requestedBy', { date: dateTime(r.requested_at), name: r.requested_by_name })],
            [t('refunds.detail.decision'), r.decided_at
              ? `${t('refunds.detail.decisionLine', { status: r.status === 'REJECTED' ? t('refunds.detail.rejectedWord') : t('refunds.detail.approvedWord'), date: dateTime(r.decided_at), name: r.decided_by_name })}${r.decision_note ? `: ${r.decision_note}` : ''}`
              : t('refunds.detail.waitingApproval')],
          ]} />
        </Panel>
        <Panel title={t('refunds.detail.originalSale')} icon={<Receipt size={19} />}>
          <Facts items={[
            [t('refunds.detail.sale'), <Link className="link" to={`/sales/${r.sale_id}`}>{r.sale_reference}</Link>], [t('refunds.detail.saleDate'), dateTime(r.sale_created_at)],
            [t('refunds.detail.saleTotal'), xaf(r.sale_total_xaf)], [t('refunds.detail.stillRefundable'), xaf(r.sale_refundable_xaf)],
            [t('refunds.detail.salesLocation'), <Link className="link" to={`/locations/${r.operation_id}`}>{r.operation_name} ({r.operation_code})</Link>],
            [t('refunds.detail.seller'), r.seller_name],
          ]} />
        </Panel>
      </div>

      <div className="grid-2">
        <Panel title={t('refunds.detail.cashPayment')} icon={<Banknote size={19} />}>
          {r.status === 'PAID' ? (
            <Facts items={[
              [t('refunds.detail.fund'), r.fund_source ? L.fund(r.fund_source) : '—'],
              ...(r.fund_source === 'SHIFT'
                ? [[t('refunds.detail.cashShift'), r.shift_seller_name ? t('refunds.detail.shiftOf', { name: r.shift_seller_name }) : '—']] as [string, string][]
                : [[t('refunds.detail.advanceRef'), r.advance_reference ?? '—'], [t('refunds.detail.advanceAmount'), r.advance_amount_xaf == null ? '—' : xaf(r.advance_amount_xaf)],
                   [t('refunds.detail.unusedReturned'), r.advance_returned_xaf == null ? '—' : xaf(r.advance_returned_xaf)]] as [string, string][]),
              [t('refunds.detail.handedTo'), r.recipient_name ?? '—'], [t('refunds.detail.recipientAck'), yesNo(r.recipient_acknowledged)],
              [t('refunds.detail.recorded'), r.paid_at ? t('refunds.detail.requestedBy', { date: dateTime(r.paid_at), name: r.paid_by_name }) : '—'],
              [t('refunds.detail.note'), r.payment_note ?? '—'],
            ]} />
          ) : <p className="muted">{unpaid ? t('refunds.detail.notPaid') : decidable ? t('refunds.detail.payableAfter') : t('refunds.detail.noPayment')}</p>}
        </Panel>
        <Panel title={t('refunds.detail.returnedStock')} icon={<Boxes size={19} />}>
          <p className="muted small">{t('refunds.detail.neverAuto')}</p>
          {r.stock_returns.length === 0 ? <p className="muted">{t('refunds.detail.noReturned')}</p> : (
            <ul className="check-list">{r.stock_returns.map(s => (
              <li key={s.id}><span>{s.quantity_delta} × {s.product_name}<small className="block">{dateTime(s.created_at)}</small></span>
                <span className={`pill pill-${inventoryLabels(t).adjustmentStatus[s.status][1]}`}>{inventoryLabels(t).adjustmentStatus[s.status][0]}</span></li>
            ))}</ul>
          )}
          {r.stock_returns.length > 0 && <Link className="link" to="/inventory?tab=approvals">{t('refunds.detail.openApprovals')}</Link>}
        </Panel>
      </div>

      <div className="grid-2">
        <EvidencePanel refund={r} onChanged={reload} />
        <Panel title={t('refunds.detail.history')} icon={<History size={19} />}>
          <ul className="timeline compact">{r.events.map(e => (
            <li key={e.id} className={EVENT_DOT[e.event_type] ?? ''}>
              <span className="when">{dateTime(e.created_at)}</span>
              <div><b>{eventLabel(e.event_type)}</b><small>{[e.actor_name, e.details].filter(Boolean).join(' · ')}</small></div>
            </li>
          ))}</ul>
        </Panel>
      </div>

      {prompt && <ReasonModal prompt={prompt} busy={action.busy} error={action.error} onSubmit={submitPrompt} onClose={close} />}
      {modal === 'pay' && <PayRefundModal refund={r} onClose={close} onDone={done} />}
      {modal === 'stock' && <StockReturnModal refund={r} secondApprover={secondApprover} onClose={close} onDone={done} />}
    </>
  );
}

function EvidencePanel({ refund: r, onChanged }: { refund: RefundDetail; onChanged: () => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const action = useAction();
  const upload = async (file?: File) => {
    if (file && await action.run(() => refundsApi.addEvidence(r.id, file), t('refunds.detail.evidenceSaved')) !== undefined) onChanged();
    if (input.current) input.current.value = '';
  };
  return (
    <Panel title={t('refunds.detail.evidence', { count: r.evidence.length })} icon={<Paperclip size={19} />}
      action={<button className="btn sm" disabled={action.busy} onClick={() => input.current?.click()}><Upload size={15} />{action.busy ? t('refunds.detail.uploading') : t('refunds.detail.addFile')}</button>}>
      <input ref={input} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => upload(e.target.files?.[0])} />
      <ErrorNote error={action.error} />
      {r.evidence.length === 0 ? <p className="muted">{t('refunds.detail.evidenceHint')}</p> : (
        <ul className="check-list">{r.evidence.map(f => (
          <li key={f.id}>
            <span><FileText size={15} aria-hidden="true" /> {f.file_name}<small className="block">{dateTime(f.uploaded_at)}{f.uploaded_by_name ? ` · ${f.uploaded_by_name}` : ''}</small></span>
            <button className="btn sm" onClick={() => action.run(async () => saveFile(await refundsApi.evidenceFile(r.id, f.id), f.file_name))}>{t('refunds.detail.download')}</button>
          </li>
        ))}</ul>
      )}
    </Panel>
  );
}
