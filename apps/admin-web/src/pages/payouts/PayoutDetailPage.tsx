import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ban, Check, FileText, HandCoins, History, Info, Paperclip, Undo2, Upload, User, X } from 'lucide-react';
import { payoutsApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Facts, Loading, Note, PageHeader, Panel, ReasonModal, type ReasonText } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { saveFile } from '../../utils/files';
import { periodLabel } from '../../utils/payouts';
import { dateLocale } from '../../i18n';
import { payoutLabels } from '../../i18n/labels';
import { sharedLabels } from '../../i18n/shared';
import type { PayoutDetail } from '../../types/models';
import { PayoutStatusPill } from './PayoutPills';
import { PayPayoutModal } from './PayPayoutModal';

/** Timeline dot colour per payout event (styling only; the labels are translated). */
const EVENT_DOT: Record<string, string> = {
  RECORDED: 'dot-gold', APPROVED: 'dot-blue', REJECTED: '', CANCELLED: '', PAID: 'dot-green', EVIDENCE_ADDED: 'dot-purple',
  REVERSAL_REQUESTED: 'dot-purple', REVERSED: '', REVERSAL_REJECTED: 'dot-blue',
};

type Prompt = ReasonText & { run: (note: string) => Promise<unknown>; success: string };

/** A payout: approval, payment confirmation, evidence, reversal and history. */
export function PayoutDetailPage() {
  const { t } = useTranslation();
  const L = payoutLabels(t);
  const { id } = useParams();
  const { session } = useAuth();
  const { data: p, error, loading, reload } = useLoad(() => payoutsApi.get(id!), [id]);
  const action = useAction();
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [paying, setPaying] = useState(false);

  if (loading && !p) return <Loading />;
  if (!p) return <ErrorNote error={error} retry={reload} />;
  const me = session!.user.id;
  const own = p.requested_by === me, ownReversal = p.reversal_requested_by === me;
  const approving = p.status === 'PENDING_APPROVAL', toPay = p.status === 'APPROVED', paid = p.status === 'PAID', reversing = p.status === 'REVERSAL_PENDING';
  const mobile = p.method !== 'CASH';
  const period = periodLabel(p.period_starts_on, p.period_ends_on, dateLocale());

  async function submitPrompt(note: string) {
    if (prompt && await action.run(() => prompt.run(note), prompt.success) !== undefined) { setPrompt(null); reload(); }
  }
  const close = () => { setPrompt(null); action.setError(''); };
  const ask = (x: Prompt) => setPrompt(x);

  return (
    <>
      <PageHeader title={p.reference} badge={<PayoutStatusPill status={p.status} />}
        subtitle={t('payouts.detail.recorded', { date: dateTime(p.requested_at), name: p.requested_by_name })}
        crumbs={[[t('payouts.page.title'), '/payouts'], [p.reference]]}
        actions={<>
          {approving && <>
            <button className="btn" disabled={own} title={own ? t('payouts.detail.mustDecide') : undefined}
              onClick={() => ask({ title: t('payouts.detail.rejectTitle'), label: t('payouts.detail.rejectLabel'), confirm: t('payouts.detail.rejectConfirm'), success: t('payouts.detail.rejectedSaved'), run: n => payoutsApi.reject(p.id, n) })}>
              <X size={16} />{t('payouts.detail.reject')}</button>
            <button className="btn gold" disabled={own} title={own ? t('payouts.detail.mustApprove') : undefined}
              onClick={() => ask({ title: t('payouts.detail.approveTitle'), label: t('payouts.detail.noteOptional'), confirm: t('payouts.detail.approveConfirm'), required: false,
                success: t('payouts.detail.approvedSaved'), run: n => payoutsApi.approve(p.id, n || undefined) })}>
              <Check size={16} />{t('payouts.detail.approve')}</button>
          </>}
          {toPay && <button className="btn gold" onClick={() => setPaying(true)}><HandCoins size={16} />{t('payouts.detail.markPaid')}</button>}
          {paid && <button className="btn" onClick={() => ask({ title: t('payouts.detail.requestReversal'), label: t('payouts.detail.reversalLabel'), confirm: t('payouts.detail.requestReversal'),
            success: p.requires_approval ? t('payouts.detail.reversalRequested') : t('payouts.detail.reversed'), run: n => payoutsApi.requestReversal(p.id, n) })}>
            <Undo2 size={16} />{t('payouts.detail.reverseButton')}</button>}
          {reversing && <>
            <button className="btn" disabled={ownReversal} title={ownReversal ? t('payouts.detail.mustDecideReversal') : undefined}
              onClick={() => ask({ title: t('payouts.detail.keepTitle'), label: t('payouts.detail.refuseLabel'), confirm: t('payouts.detail.keepConfirm'), success: t('payouts.detail.refusedSaved'), run: n => payoutsApi.rejectReversal(p.id, n) })}>
              <X size={16} />{t('payouts.detail.refuseReversal')}</button>
            <button className="btn gold" disabled={ownReversal} title={ownReversal ? t('payouts.detail.mustApproveReversal') : undefined}
              onClick={() => ask({ title: t('payouts.detail.approveReversalTitle'), label: t('payouts.detail.noteOptional'), confirm: t('payouts.detail.reverseConfirm'), required: false,
                success: t('payouts.detail.reversed'), run: n => payoutsApi.approveReversal(p.id, n || undefined) })}>
              <Check size={16} />{t('payouts.detail.approveReversal')}</button>
          </>}
          {(approving || toPay) && <button className="btn danger" onClick={() => ask({ title: t('payouts.detail.cancelTitle'), label: t('payouts.detail.cancelLabel'), confirm: t('payouts.detail.cancelConfirm'), required: false,
            success: t('payouts.detail.cancelledSaved'), run: n => payoutsApi.cancel(p.id, n || undefined) })}><Ban size={16} />{t('payouts.detail.cancel')}</button>}
        </>} />
      <ErrorNote error={action.error && !prompt ? action.error : ''} />
      {approving && own && <Note>{t('payouts.detail.youRecorded')}</Note>}
      {toPay && <Note tone="warn">{t('payouts.detail.toPay', { provider: mobile ? t('payouts.detail.withProviderRef') : '' })}</Note>}
      {reversing && <Note tone="warn">{t('payouts.detail.reversing', {
        by: p.reversal_requested_by_name ? t('payouts.detail.by', { name: p.reversal_requested_by_name }) : '',
        reason: p.reversal_reason,
        next: ownReversal ? t('payouts.detail.nextOther') : t('payouts.detail.nextApprove'),
      })}</Note>}

      <div className="grid-2">
        <Panel title={t('payouts.detail.info')} icon={<Info size={19} />}>
          <Facts items={[
            [t('payouts.detail.amount'), <b>{xaf(p.amount_xaf)}</b>], [t('payouts.detail.method'), L.method(p.method)],
            [t('payouts.detail.earningPeriod'), period], [t('payouts.detail.note'), p.note ?? '—'],
            [t('payouts.detail.approval'), p.requires_approval ? t('payouts.detail.approvalRequired') : t('payouts.detail.approvalNotRequired')],
            [t('payouts.detail.decision'), p.decided_at
              ? t('payouts.detail.decisionLine', {
                word: p.status === 'REJECTED' ? t('payouts.detail.rejectedWord') : t('payouts.detail.approvedWord'),
                date: dateTime(p.decided_at), name: p.decided_by_name, note: p.decision_note ? `: ${p.decision_note}` : '',
              })
              : approving ? t('payouts.detail.waiting') : '—'],
          ]} />
        </Panel>
        <Panel title={t('payouts.detail.seller')} icon={<User size={19} />}>
          <Facts items={[
            [t('payouts.detail.seller'), <Link className="link" to={`/users/${p.seller_id}?tab=earnings`}>{p.seller_name}</Link>],
            [t('payouts.detail.role'), p.seller_role ? sharedLabels(t).sellerRole(p.seller_role) : '—'],
            ...(mobile ? [[t('payouts.detail.paidTo'), `${p.destination_name} · ${p.destination_phone}`], [t('payouts.detail.providerRef'), p.provider_reference ?? t('payouts.detail.notPaidYet')]] as [string, string][] : []),
            [t('payouts.detail.paid'), p.paid_at ? t('payouts.detail.paidLine', { date: dateTime(p.paid_at), name: p.paid_by_name, note: p.payment_note ? `: ${p.payment_note}` : '' }) : t('payouts.detail.notPaidYet')],
            ...(p.reversed_at ? [[t('payouts.detail.reversedWord'), t('payouts.detail.reversedLine', { date: dateTime(p.reversed_at), name: p.reversed_by_name, reason: p.reversal_reason })]] as [string, string][] : []),
          ]} />
        </Panel>
      </div>

      <div className="grid-2">
        <EvidencePanel payout={p} onChanged={reload} />
        <Panel title={t('payouts.detail.history')} icon={<History size={19} />}>
          <ul className="timeline compact">{p.events.map(e => (
            <li key={e.id} className={EVENT_DOT[e.event_type] ?? ''}>
              <span className="when">{dateTime(e.created_at)}</span>
              <div><b>{L.event(e.event_type)}</b><small>{[e.actor_name, e.details].filter(Boolean).join(' · ')}</small></div>
            </li>
          ))}</ul>
        </Panel>
      </div>

      {prompt && <ReasonModal prompt={prompt} busy={action.busy} error={action.error} onSubmit={submitPrompt} onClose={close} />}
      {paying && <PayPayoutModal payout={p} onClose={() => setPaying(false)} onDone={() => { setPaying(false); reload(); }} />}
    </>
  );
}

function EvidencePanel({ payout: p, onChanged }: { payout: PayoutDetail; onChanged: () => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const action = useAction();
  const closed = p.status === 'REJECTED' || p.status === 'CANCELLED';
  const upload = async (file?: File) => {
    if (file && await action.run(() => payoutsApi.addEvidence(p.id, file), t('payouts.detail.evidenceSaved')) !== undefined) onChanged();
    if (input.current) input.current.value = '';
  };
  return (
    <Panel title={t('payouts.detail.evidence', { count: p.evidence.length })} icon={<Paperclip size={19} />}
      action={!closed && <button className="btn sm" disabled={action.busy} onClick={() => input.current?.click()}><Upload size={15} />{action.busy ? t('payouts.detail.uploading') : t('payouts.detail.addFile')}</button>}>
      <input ref={input} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={e => upload(e.target.files?.[0])} />
      <ErrorNote error={action.error} />
      {p.evidence.length === 0 ? <p className="muted">{t('payouts.detail.evidenceHint')}</p> : (
        <ul className="check-list">{p.evidence.map(f => (
          <li key={f.id}>
            <span><FileText size={15} aria-hidden="true" /> {f.file_name}<small className="block">{dateTime(f.uploaded_at)}{f.uploaded_by_name ? ` · ${f.uploaded_by_name}` : ''}</small></span>
            <button className="btn sm" onClick={() => action.run(async () => saveFile(await payoutsApi.evidenceFile(p.id, f.id), f.file_name))}>{t('payouts.detail.download')}</button>
          </li>
        ))}</ul>
      )}
    </Panel>
  );
}
