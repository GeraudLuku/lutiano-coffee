import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Plus, X } from 'lucide-react';
import { payoutsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { DataTable, ErrorNote, FilterBar, Note, Pager, Panel, ReasonModal, SearchInput, SelectFilter, TitleCell, ListState, type ReasonText } from '../../components/ui';
import { dateTime } from '../../utils/format';
import { payoutLabels } from '../../i18n/labels';
import type { PayoutDestination } from '../../types/models';
import { DestinationModal } from './DestinationModal';
import { VerifyNumberModal } from './VerifyNumberModal';
import { DestinationStatusPill } from './PayoutPills';

/** Mobile money numbers sellers are paid to. A new number must be verified by an administrator other than the one who added it. */
export function DestinationsTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const L = payoutLabels(t);
  const [q, setQ, search] = useDebouncedState('');
  const [status, setStatus] = useState('');
  const [provider, setProvider] = useState('');
  const [adding, setAdding] = useState(false);
  const [rejecting, setRejecting] = useState<PayoutDestination | null>(null);
  const [verifying, setVerifying] = useState<PayoutDestination | null>(null);
  const { data, items, summary, error, loading, pager, reload } = usePagedQuery(
    (page, size) => payoutsApi.destinations({ status, provider, q: search, page, size }), [status, provider, search]);
  const action = useAction();
  const changed = () => { reload(); onChanged(); };
  const prompt: ReasonText = { title: t('payouts.numbers.rejectTitle'), label: t('payouts.numbers.rejectLabel'), confirm: t('payouts.numbers.rejectConfirm') };

  return (
    <Panel action={<button className="btn gold sm" onClick={() => setAdding(true)}><Plus size={15} />{t('payouts.numbers.add')}</button>}>
      <Note>{t('payouts.numbers.note')}
        {summary ? ` ${t('payouts.numbers.awaiting', { count: Number(summary.pending) })}` : ''}</Note>
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder={t('payouts.numbers.searchNumber')} />
        <SelectFilter label={t('payouts.list.status')} value={status} onChange={setStatus} allLabel={t('payouts.list.allStatuses')}
          options={Object.entries(L.destination).map(([k, v]) => [k, v[0]] as [string, string])} />
        <SelectFilter label={t('payouts.numbers.provider')} value={provider} onChange={setProvider} allLabel={t('payouts.numbers.allProviders')}
          options={[['MTN_MOMO', L.method('MTN_MOMO')], ['ORANGE_MONEY', L.method('ORANGE_MONEY')]]} />
      </FilterBar>
      <ErrorNote error={error || action.error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('payouts.numbers.empty'), text: t('payouts.numbers.emptyText') }}>
        <DataTable rows={items} rowKey={d => d.id} columns={[
          { header: t('payouts.balances.seller'), cell: d => <TitleCell title={d.seller_name} sub={t('payouts.numbers.added', { date: dateTime(d.created_at), name: d.created_by_name })} /> },
          { header: t('payouts.numbers.provider'), cell: d => L.method(d.provider) },
          { header: t('payouts.numbers.number'), cell: d => <TitleCell title={<b>{d.phone}</b>} sub={d.account_name} /> },
          { header: t('payouts.list.status'), cell: d => <TitleCell title={<DestinationStatusPill status={d.status} />}
            sub={d.verified_at ? t('payouts.numbers.verifiedLine', {
              word: d.status === 'REJECTED' ? t('payouts.numbers.rejectedWord') : t('payouts.numbers.verifiedWord'),
              date: dateTime(d.verified_at), name: d.verified_by_name,
              note: d.status === 'REJECTED' && d.note ? t('payouts.numbers.noteSuffix', { note: d.note }) : '',
            }) : undefined} /> },
          { header: '', align: 'right', cell: d => d.status !== 'PENDING' ? null : (
            <span className="row-actions">
              <button className="btn sm" onClick={() => setRejecting(d)}><X size={14} />{t('payouts.numbers.reject')}</button>
              <button className="btn gold sm" onClick={() => setVerifying(d)}><Check size={14} />{t('payouts.numbers.verify')}</button>
            </span>) },
        ]} />
      </ListState>
      <Pager {...pager} />
      {verifying && <VerifyNumberModal destination={verifying} onClose={() => setVerifying(null)} onDone={() => { setVerifying(null); changed(); }} />}
      {adding && <DestinationModal onClose={() => setAdding(false)} onDone={() => { setAdding(false); changed(); }} />}
      {rejecting && <ReasonModal prompt={prompt} busy={action.busy} error={action.error}
        onSubmit={async note => { if (await action.run(() => payoutsApi.rejectDestination(rejecting.id, note), t('payouts.numbers.rejected')) !== undefined) { setRejecting(null); changed(); } }}
        onClose={() => { setRejecting(null); action.setError(''); }} />}
    </Panel>
  );
}
