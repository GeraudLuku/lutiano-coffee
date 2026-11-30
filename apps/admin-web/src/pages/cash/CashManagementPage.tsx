import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowUpRight, ClipboardCheck, HandCoins, Timer, Wallet } from 'lucide-react';
import { cashApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ErrorNote, Note, PageHeader, Pager, Panel, StatCard, StatRow, Tabs, ListState } from '../../components/ui';
import { num, xaf } from '../../utils/format';
import { OutflowsTable, RemittancesTable, ShiftsTable } from './CashTables';
import { useCashActions } from './useCashActions';

type Tab = 'open' | 'review' | 'closed' | 'outflows' | 'remittances';
const TABS: Tab[] = ['open', 'review', 'closed', 'outflows', 'remittances'];

/**
 * A09 Cash Management: seller cash shifts and their custody. Expected cash = opening float + cash sales − refunds paid
 * − approved outflows − remittances. Remittances stay outstanding until the recipient acknowledges them.
 */
export function CashManagementPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTabParam(TABS, 'open');
  const summary = useLoad(() => cashApi.summary(), []);
  const s = summary.data;

  return (
    <>
      <PageHeader title={t('cash.page.title')} subtitle={t('cash.page.subtitle')}
        crumbs={[[t('nav.sales'), '/sales'], [t('cash.page.title')]]} />
      <ErrorNote error={summary.error} retry={summary.reload} />
      <StatRow five>
        <StatCard tone="green" icon={<Timer size={20} />} value={s ? num(s.open_shifts) : '—'} label={t('cash.page.openShifts')} />
        <StatCard tone="blue" icon={<Wallet size={20} />} value={s ? xaf(s.cash_in_open_shifts_xaf) : '—'} label={t('cash.page.cashInOpen')} />
        <StatCard tone="red" icon={<ClipboardCheck size={20} />} value={s ? num(s.shifts_to_review) : '—'} label={t('cash.page.shiftsToReview')} />
        <StatCard tone="amber" icon={<ArrowUpRight size={20} />} value={s ? num(s.pending_outflows) : '—'} label={t('cash.page.outflowsAwaiting')} />
        <StatCard tone="purple" icon={<HandCoins size={20} />} value={s ? xaf(s.outstanding_remittances_xaf) : '—'}
          label={t('cash.page.outstandingRemittances', { count: s ? Number(s.outstanding_remittances) : 0 })} />
      </StatRow>
      {s && s.disputed_remittances > 0 && (
        <Note tone="warn" icon={<AlertTriangle size={16} />}>{t('cash.page.disputed', { count: Number(s.disputed_remittances) })}</Note>
      )}
      <Tabs value={tab} onChange={setTab} tabs={[
        ['open', `${t('cash.page.tabOpen')}${s ? ` (${s.open_shifts})` : ''}`],
        ['review', `${t('cash.page.tabReview')}${s?.shifts_to_review ? ` (${s.shifts_to_review})` : ''}`],
        ['closed', t('cash.page.tabClosed')],
        ['outflows', `${t('cash.page.tabOutflows')}${s?.pending_outflows ? ` (${s.pending_outflows})` : ''}`],
        ['remittances', `${t('cash.page.tabRemittances')}${s?.outstanding_remittances ? ` (${s.outstanding_remittances})` : ''}`],
      ]} />
      {tab === 'open' && <ShiftsTab status="OPEN" />}
      {tab === 'review' && <ShiftsTab review />}
      {tab === 'closed' && <ShiftsTab status="CLOSED" />}
      {tab === 'outflows' && <OutflowsTab onChanged={summary.reload} />}
      {tab === 'remittances' && <RemittancesTab onChanged={summary.reload} />}
    </>
  );
}

function ShiftsTab({ status, review }: { status?: 'OPEN' | 'CLOSED'; review?: boolean }) {
  const { t } = useTranslation();
  const { data, items, error, loading, reload, pager } = usePagedQuery(
    (page, size) => cashApi.shifts({ status: review ? 'CLOSED' : status, review: review ? 'OPEN_REVIEW' : undefined, page, size }), [status, review]);
  return (
    <Panel>
      <ErrorNote error={error} retry={reload} />
      {review && <p className="muted small">{t('cash.page.reviewDesc')}</p>}
      <ListState loading={loading} data={data} items={items} empty={{ title: review ? t('cash.page.noVariances') : t('cash.page.noShifts') }}><ShiftsTable rows={items} /></ListState>
      <Pager {...pager} />
    </Panel>
  );
}

function OutflowsTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const { data, items, error, loading, reload, pager } = usePagedQuery((page, size) => cashApi.outflows({ page, size }), []);
  const actions = useCashActions(() => { reload(); onChanged(); });
  return (
    <Panel>
      <ErrorNote error={error} retry={reload} />
      <p className="muted small">{t('cash.page.outflowsDesc')}</p>
      <ListState loading={loading} data={data} items={items} empty={{ title: t('cash.page.noOutflows') }}><OutflowsTable rows={items} actions={actions.outflowActions} /></ListState>
      <Pager {...pager} />
      {actions.modals}
    </Panel>
  );
}

function RemittancesTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const { data, items, error, loading, reload, pager } = usePagedQuery((page, size) => cashApi.remittances({ page, size }), []);
  const actions = useCashActions(() => { reload(); onChanged(); });
  return (
    <Panel>
      <ErrorNote error={error} retry={reload} />
      <p className="muted small">{t('cash.page.remittancesDesc')}</p>
      <ListState loading={loading} data={data} items={items} empty={{ title: t('cash.page.noRemittances') }}><RemittancesTable rows={items} actions={actions.remittanceActions} /></ListState>
      <Pager {...pager} />
      {actions.modals}
    </Panel>
  );
}
