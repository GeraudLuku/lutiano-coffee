import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { customersApi, loyaltyApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { useDebouncedState } from '../../hooks/useDebounced';
import { Field, FormGrid, FormModal, Note } from '../../components/ui';
import { useLoyaltyLabels } from '../../i18n/shared';

/** Design 8.4: manual add or deduct with a reason. Deductions cannot take a balance below zero. */
export function AdjustModal({ customerId, onClose, onDone }: { customerId?: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.adjust';
  const [find, setFind, search] = useDebouncedState('');
  const members = useLoad(() => (customerId ? Promise.resolve([]) : customersApi.list({ q: search, size: 10 }).then(p => p.items)), [customerId, search]);
  const [member, setMember] = useState(customerId ?? '');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('GOODWILL');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const chosen = (members.data ?? []).find(x => x.id === member);

  async function submit() {
    const ok = await run(() => loyaltyApi.adjust({ customerId: member, points: direction * Number(amount), reason, note }), t(`${m}.done`));
    if (ok) onDone();
  }

  return (
    <FormModal title={t(`${m}.title`)} submitLabel={direction > 0 ? t(`${m}.addPoints`) : t(`${m}.deductPoints`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      {!customerId && (
        <Field label={t(`${m}.findMember`)} hint={t(`${m}.findHint`)}>
          <input className="input" value={find} onChange={e => setFind(e.target.value)} placeholder={t(`${m}.search`)} autoFocus />
        </Field>
      )}
      {!customerId && (
        <Field label={t(`${m}.member`)} required hint={chosen ? t(`${m}.balance`, { points: L.pts(chosen.points_balance) }) : members.data?.length === 10 ? t(`${m}.moreMatches`) : undefined}>
          <select className="input" value={member} onChange={e => setMember(e.target.value)} required>
            <option value="">{t(`${m}.chooseMember`)}</option>{(members.data ?? []).map(x => <option key={x.id} value={x.id}>{x.full_name} ({x.code} · {x.phone})</option>)}
          </select>
        </Field>
      )}
      <FormGrid>
        <Field label={t(`${m}.type`)} required>
          <select className="input" value={direction} onChange={e => setDirection(Number(e.target.value) as 1 | -1)}>
            <option value={1}>{t(`${m}.addOption`)}</option><option value={-1}>{t(`${m}.deductOption`)}</option>
          </select>
        </Field>
        <Field label={t(`${m}.points`)} required><input className="input" type="number" min={1} step={1} value={amount} onChange={e => setAmount(e.target.value)} required /></Field>
      </FormGrid>
      <Field label={t(`${m}.reason`)} required>
        <select className="input" value={reason} onChange={e => setReason(e.target.value)}>
          {L.adjustmentReasons.map(k => <option key={k} value={k}>{L.adjustmentReason(k)}</option>)}
        </select>
      </Field>
      <Field label={t(`${m}.explanation`)} required><textarea className="input" rows={2} value={note} onChange={e => setNote(e.target.value)} required maxLength={500} /></Field>
      <Note>{direction > 0 ? t(`${m}.addNote`) : t(`${m}.deductNote`)}</Note>
    </FormModal>
  );
}
