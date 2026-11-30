import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loyaltyApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ErrorNote, Pager, Panel, ReasonModal, ListState } from '../../components/ui';
import { RedemptionsTable } from './RedemptionsTable';

export function RedemptionsTab() {
  const { t } = useTranslation();
  const { data, items, error, loading, reload, pager } = usePagedQuery((page, size) => loyaltyApi.redemptions({ page, size }), []);
  const [reversing, setReversing] = useState<string | null>(null);
  const action = useAction();
  return (
    <Panel title={t('loyalty.redemptions.title')}>
      <ErrorNote error={error} retry={reload} />
      <p className="muted small">{t('loyalty.redemptions.reverseNote')}</p>
      <ListState loading={loading} data={data} items={items} empty={{ title: t('loyalty.redemptions.empty') }}><RedemptionsTable rows={items} withCustomer onReverse={setReversing} /></ListState>
      <Pager {...pager} />
      {reversing && (
        <ReasonModal prompt={{ title: t('loyalty.redemptions.reverseTitle'), label: t('loyalty.redemptions.reason'), confirm: t('loyalty.redemptions.reverse') }} busy={action.busy} error={action.error}
          onClose={() => { setReversing(null); action.setError(''); }}
          onSubmit={async reason => { if (await action.run(() => loyaltyApi.reverseRedemption(reversing, reason), t('loyalty.redemptions.done'))) { setReversing(null); reload(); } }} />
      )}
    </Panel>
  );
}
