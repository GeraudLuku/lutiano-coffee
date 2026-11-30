import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { earningsApi, staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Field, FilterBar, FormGrid, FormModal, LabelPill, Note, Pager, Panel, TitleCell, ListState } from '../../components/ui';
import { useEarningsLabels } from '../../i18n/shared';
import { dateTime, signedXaf } from '../../utils/format';
import type { EarningAdjustmentType } from '../../types/models';

const ADJUSTMENT_TYPES: EarningAdjustmentType[] = ['REFUND_REVERSAL', 'BONUS_REVERSAL', 'RECOVERY', 'MANUAL', 'CAMPAIGN'];

/** Every change to earnings outside sale commissions: refund and bonus reversals, recoveries and manual corrections. */
export function AdjustmentsTab({ sellerId }: { sellerId?: string }) {
  const { t } = useTranslation();
  const E = useEarningsLabels();
  const [type, setType] = useState<EarningAdjustmentType | ''>('');
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery((page, size) => earningsApi.adjustments({ sellerId, type, page, size }), [sellerId, type]);
  const [adding, setAdding] = useState(false);
  const typeMap = Object.fromEntries(ADJUSTMENT_TYPES.map(k => [k, E.adjustmentType(k)])) as Record<EarningAdjustmentType, [string, string]>;
  const title = summary
    ? `${t('commissions.adjustments.title')} ${t('commissions.adjustments.summary', { count: Number(summary.adjustments), amount: signedXaf(Number(summary.amount_xaf)) })}`
    : t('commissions.adjustments.title');
  return (
    <Panel title={title} action={<button className="btn gold sm" onClick={() => setAdding(true)}><Plus size={15} />{t('commissions.adjustments.newAdjustment')}</button>}>
      <FilterBar>
        <select className="input" value={type} onChange={e => setType(e.target.value as EarningAdjustmentType | '')} aria-label={t('commissions.adjustments.typeAria')}>
          <option value="">{t('commissions.adjustments.allTypes')}</option>{ADJUSTMENT_TYPES.map(k => <option key={k} value={k}>{E.adjustmentType(k)[0]}</option>)}
        </select>
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('commissions.adjustments.emptyTitle') }}>
        <DataTable rows={items} rowKey={a => a.id} columns={[
          { header: t('commissions.adjustments.colAdjustment'), cell: a => <TitleCell title={a.reference} sub={dateTime(a.created_at)} /> },
          ...(sellerId ? [] : [{ header: t('commissions.adjustments.colSeller'), cell: (a: typeof items[number]) => <Link className="link" to={`/users/${a.seller_id}?tab=earnings`}>{a.seller_name}</Link> }]),
          { header: t('commissions.adjustments.colType'), cell: a => <LabelPill map={typeMap} value={a.adjustment_type} /> },
          { header: t('commissions.adjustments.colReason'), cell: a => <TitleCell title={a.note ?? '—'} sub={a.source_type === 'REFUND' && a.source_id ? <Link className="link" to={`/sales/refunds/${a.source_id}`}>{t('commissions.adjustments.openRefund')}</Link> : a.created_by_name ?? undefined} /> },
          { header: t('commissions.adjustments.colAmount'), align: 'right', cell: a => <b className={a.amount_xaf < 0 ? 'warn' : 'ok'}>{signedXaf(Number(a.amount_xaf))}</b> },
        ]} />
      </ListState>
      <Pager {...pager} />
      {adding && <AdjustModal sellerId={sellerId} onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
    </Panel>
  );
}

function AdjustModal({ sellerId, onClose, onDone }: { sellerId?: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const m = 'commissions.adjustments.modal';
  const sellers = useLoad(() => (sellerId ? Promise.resolve([]) : staffApi.all().then(all => all.filter(s => s.role === 'SELLER'))), [sellerId]);
  const [seller, setSeller] = useState(sellerId ?? '');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  async function submit() {
    if (await run(() => earningsApi.adjust({ sellerId: seller, amountXaf: direction * Number(amount), note }), t(`${m}.posted`))) onDone();
  }
  return (
    <FormModal title={t(`${m}.title`)} submitLabel={direction > 0 ? t(`${m}.submitAdd`) : t(`${m}.submitDeduct`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      {!sellerId && (
        <Field label={t(`${m}.seller`)} required>
          <select className="input" value={seller} onChange={e => setSeller(e.target.value)} required>
            <option value="">{t(`${m}.chooseSeller`)}</option>{(sellers.data ?? []).map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </Field>
      )}
      <FormGrid>
        <Field label={t(`${m}.type`)} required>
          <select className="input" value={direction} onChange={e => setDirection(Number(e.target.value) as 1 | -1)}>
            <option value={1}>{t(`${m}.add`)}</option><option value={-1}>{t(`${m}.deduct`)}</option>
          </select>
        </Field>
        <Field label={t(`${m}.amount`)} required><input className="input" type="number" min={1} value={amount} onChange={e => setAmount(e.target.value)} required /></Field>
      </FormGrid>
      <Field label={t(`${m}.reason`)} required><textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} required maxLength={500} /></Field>
      <Note>{t(`${m}.note`)}</Note>
    </FormModal>
  );
}
