import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { commissionsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ChoiceTiles, DataTable, Field, FormGrid, FormModal, Note, Pager } from '../../components/ui';
import { useEarningsLabels, useSharedLabels } from '../../i18n/shared';
import { dateTime } from '../../utils/format';
import type { CommissionBasis, CommissionRule, Product, SellerRole } from '../../types/models';

/** Sets (or ends) the commission of one product for one seller role; previous rates stay in the history below. */
export function RuleModal({ product, role, rule, onClose, onDone }: {
  product: Product; role: SellerRole; rule?: CommissionRule; onClose: () => void; onDone: () => void;
}) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const E = useEarningsLabels();
  const [basis, setBasis] = useState<CommissionBasis>(rule?.basis ?? 'PERCENT');
  const [rate, setRate] = useState(rule ? String(rule.basis === 'PERCENT' ? rule.rate / 100 : rule.rate) : '');
  const [note, setNote] = useState('');
  const save = useAction();
  const end = useAction();
  const history = usePagedQuery((page, size) => commissionsApi.history(product.id, role, { page, size }), [product.id, role]);

  async function submit() {
    const value = Number(rate);
    const ok = await save.run(() => commissionsApi.saveRule({ productId: product.id, sellerRole: role, basis, rate: basis === 'PERCENT' ? Math.round(value * 100) : Math.round(value), note }),
      t('commissions.rule.saved'));
    if (ok) onDone();
  }

  return (
    <FormModal title={t('commissions.rule.title', { product: product.name, role: S.sellerRole(role) })}
      submitLabel={rule ? t('commissions.rule.change') : t('commissions.rule.set')} busy={save.busy} error={save.error || end.error}
      onSubmit={submit} onClose={onClose}>
      <Field label={t('commissions.rule.basis')} required group>
        <ChoiceTiles name="basis" value={basis} onChange={setBasis} options={[
          { value: 'PERCENT', label: t('commissions.rule.percent'), description: t('commissions.rule.percentHint') },
          { value: 'FIXED_PER_UNIT', label: t('commissions.rule.perUnit'), description: t('commissions.rule.perUnitHint') },
        ]} />
      </Field>
      <FormGrid>
        <Field label={basis === 'PERCENT' ? t('commissions.rule.rateLabel') : t('commissions.rule.amountLabel')} required>
          <input className="input" type="number" min={basis === 'PERCENT' ? 0.01 : 1} max={basis === 'PERCENT' ? 100 : undefined} step={basis === 'PERCENT' ? 0.01 : 1}
            value={rate} onChange={e => setRate(e.target.value)} required />
        </Field>
        <Field label={t('commissions.rule.note')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={255} placeholder={t('commissions.rule.notePlaceholder')} /></Field>
      </FormGrid>
      <Note>{product.kind === 'PARENT' ? t('commissions.rule.variantsNote') : ''}{t('commissions.rule.changesNote')}</Note>
      {rule && (
        <button type="button" className="btn danger sm" disabled={end.busy}
          onClick={async () => { if (await end.run(() => commissionsApi.endRule(rule.id), t('commissions.rule.stopped')) !== undefined) onDone(); }}>
          {t('commissions.rule.stop')}
        </button>
      )}
      {history.items.length > 0 && <>
        <h4 className="subhead">{t('commissions.rule.historyTitle')}</h4>
        <DataTable rows={history.items} rowKey={r => r.id} columns={[
          { header: t('commissions.rule.colRate'), cell: r => <b>{E.rateLabel(r.basis, r.rate)}</b> },
          { header: t('commissions.rule.colFrom'), cell: r => dateTime(r.created_at) },
          { header: t('commissions.rule.colUntil'), cell: r => (r.superseded_at ? dateTime(r.superseded_at) : t('commissions.rule.current')) },
          { header: t('commissions.rule.colBy'), cell: r => r.created_by_name ?? '—' },
        ]} />
        <Pager {...history.pager} />
      </>}
    </FormModal>
  );
}
