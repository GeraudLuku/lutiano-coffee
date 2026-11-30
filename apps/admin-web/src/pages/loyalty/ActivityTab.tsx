import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loyaltyApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ErrorNote, FilterBar, Pager, Panel, ListState } from '../../components/ui';
import { doualaDate } from '../../utils/format';
import { useLoyaltyLabels } from '../../i18n/shared';
import { LedgerTable } from './LedgerTable';
import { LEDGER_TYPES } from '../../utils/codes';

/** The programme-wide points ledger. */
export function ActivityTab() {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const [from, setFrom] = useState(doualaDate(-29));
  const [to, setTo] = useState(doualaDate());
  const [type, setType] = useState('');
  const { data, items, error, loading, reload, pager } = usePagedQuery((page, size) => loyaltyApi.ledger({ type, from, to, page, size }), [type, from, to]);
  return (
    <Panel title={t('loyalty.activity.title')}>
      <FilterBar labelled>
        <label><span>{t('loyalty.activity.from')}</span><input className="input" type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
        <label><span>{t('loyalty.activity.to')}</span><input className="input" type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
        <label><span>{t('loyalty.activity.type')}</span>
          <select className="input" value={type} onChange={e => setType(e.target.value)}>
            <option value="">{t('loyalty.activity.allTypes')}</option>{LEDGER_TYPES.map(k => <option key={k} value={k}>{L.ledgerType(k)[0]}</option>)}
          </select>
        </label>
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('loyalty.activity.empty') }}><LedgerTable rows={items} withCustomer /></ListState>
      <Pager {...pager} />
    </Panel>
  );
}
