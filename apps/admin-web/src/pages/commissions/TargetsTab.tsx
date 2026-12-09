import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react';
import { staffApi, targetsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ErrorNote, FilterBar, Pager, Panel, ReasonModal, ListState } from '../../components/ui';
import { TargetModal } from './TargetModal';
import { TargetsTable } from './TargetsTable';

export function TargetsTab() {
  const { t } = useTranslation();
  const sellers = useLoad(() => staffApi.all().then(all => all.filter(s => s.role === 'SELLER')), []);
  const [sellerId, setSellerId] = useState('');
  const [state, setState] = useState('CURRENT');
  const { data, items, pager, error, loading, reload } = usePagedQuery(
    (page, size) => targetsApi.list({ sellerId, state, status: state ? 'ACTIVE' : undefined, page, size }), [sellerId, state]);
  const [adding, setAdding] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const action = useAction();

  return (
    <Panel title={t('targets.tab.title')} action={<button className="btn gold sm" onClick={() => setAdding(true)}><Plus size={15} />{t('targets.tab.newTarget')}</button>}>
      <FilterBar>
        <select className="input" value={sellerId} onChange={e => setSellerId(e.target.value)} aria-label={t('targets.tab.sellerAria')}>
          <option value="">{t('targets.tab.allSellers')}</option>{(sellers.data ?? []).map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
        </select>
        <select className="input" value={state} onChange={e => setState(e.target.value)} aria-label={t('targets.tab.periodAria')}>
          <option value="CURRENT">{t('commissions.labels.targetState.CURRENT')}</option>
          <option value="UPCOMING">{t('commissions.labels.targetState.UPCOMING')}</option>
          <option value="ENDED">{t('commissions.labels.targetState.ENDED')}</option>
          <option value="">{t('targets.tab.allIncludingCancelled')}</option>
        </select>
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('targets.tab.emptyTitle'), text: t('targets.tab.emptyText') }}>
        <TargetsTable rows={items} withSeller actions={x => (x.status === 'ACTIVE' && x.bonus_paid_xaf == null
          ? <button className="icon-btn danger" aria-label={t('targets.tab.cancelAria', { name: x.name })} onClick={() => setCancelling(x.id)}><X size={15} /></button> : null)} />
      </ListState>
      <Pager {...pager} />
      {adding && <TargetModal onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      {cancelling && (
        <ReasonModal prompt={{ title: t('targets.tab.cancelTitle'), label: t('targets.tab.reason'), confirm: t('targets.tab.cancelConfirm') }} busy={action.busy} error={action.error}
          onClose={() => { setCancelling(null); action.setError(''); }}
          onSubmit={async reason => { if (await action.run(() => targetsApi.cancel(cancelling, reason), t('targets.tab.cancelled'))) { setCancelling(null); reload(); } }} />
      )}
    </Panel>
  );
}
