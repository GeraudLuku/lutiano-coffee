import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award, Coins, HandCoins, Plus, Scale, Smartphone, Target, Wallet } from 'lucide-react';
import { commissionsApi, earningsApi, payoutsApi, targetsApi } from '../../../api/services';
import { useLoad } from '../../../hooks/useLoad';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Pager, Panel, StatCard, StatRow, Tabs, TitleCell } from '../../../components/ui';
import { dateTime, num, signedXaf, xaf } from '../../../utils/format';
import { useEarningsLabels } from '../../../i18n/shared';
import type { StaffDetail } from '../../../types/models';
import { DestinationModal } from '../../payouts/DestinationModal';
import { DestinationStatusPill } from '../../payouts/PayoutPills';
import { PayoutsList } from '../../payouts/PayoutsList';
import { RecordPayoutModal } from '../../payouts/RecordPayoutModal';
import { payoutLabels } from '../../../i18n/labels';
import { StatementsTable } from '../../commissions/StatementsTable';
import { TargetsTable } from '../../commissions/TargetsTable';
import { TargetModal } from '../../commissions/TargetModal';
import { AdjustmentsTab } from '../../commissions/AdjustmentsTab';

type View = 'commissions' | 'targets' | 'statements' | 'adjustments' | 'payouts';

/** A seller's earnings: this month so far, commission lines, targets, monthly statements and adjustments. */
export function SellerEarningsTab({ user }: { user: StaffDetail }) {
  const { t } = useTranslation();
  const E = useEarningsLabels();
  const P = payoutLabels(t);
  const summary = useLoad(() => earningsApi.seller(user.id), [user.id]);
  const [view, setView] = useState<View>('commissions');
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState(false);
  const [addingNumber, setAddingNumber] = useState(false);
  const balance = useLoad(() => payoutsApi.balance(user.id), [user.id]);
  const lines = usePagedQuery((page, size) => commissionsApi.lines({ sellerId: user.id, page, size }), [user.id]);
  const targets = usePagedQuery((page, size) => targetsApi.list({ sellerId: user.id, page, size }), [user.id]);
  const statements = usePagedQuery((page, size) => earningsApi.statements(user.id, { page, size }), [user.id]);
  const c = summary.data?.current ?? {};
  return (
    <>
      <ErrorNote error={summary.error} retry={summary.reload} />
      <StatRow>
        <StatCard tone="amber" icon={<Coins size={20} />} value={xaf(c.commission_xaf ?? 0)} label={t('users.earnings.commissionMonth')} />
        <StatCard tone="purple" icon={<Award size={20} />} value={xaf(c.bonus_xaf ?? 0)} label={t('users.earnings.bonusMonth')} />
        <StatCard tone="blue" icon={<Scale size={20} />} value={signedXaf(Number(c.adjustments_xaf ?? 0))} label={t('users.earnings.adjustmentsMonth')} />
        <StatCard tone="green" icon={<Wallet size={20} />} value={xaf(c.total_xaf ?? 0)} label={t('users.earnings.earnedLive')} />
      </StatRow>
      <Tabs value={view} onChange={setView} tabs={[
        ['commissions', t('users.earnings.tabCommissions', { count: lines.pager.total })],
        ['targets', t('users.earnings.tabTargets', { count: targets.pager.total })],
        ['statements', t('users.earnings.tabStatements', { count: statements.pager.total })],
        ['adjustments', t('users.earnings.tabAdjustments')],
        ['payouts', t('users.earnings.tabPayouts')],
      ]} />
      {view === 'commissions' && (
        <Panel title={`${t('users.earnings.linesTitle')}${lines.summary ? t('users.earnings.linesSummary', { commission: xaf(lines.summary.commission_xaf), sales: xaf(lines.summary.sales_xaf) }) : ''}`} icon={<Coins size={19} />}>
          <ErrorNote error={lines.error} retry={lines.reload} />
          {lines.items.length ? (
            <DataTable rows={lines.items} rowKey={l => `${l.sale_id}-${l.line_no}`} columns={[
              { header: t('users.earnings.colSale'), cell: l => <TitleCell title={<Link className="link" to={`/sales/${l.sale_id}`}>{l.sale_reference}</Link>} sub={dateTime(l.sale_created_at)} /> },
              { header: t('users.earnings.colProduct'), cell: l => <TitleCell title={l.product_name} sub={l.operation_name} /> },
              { header: t('users.earnings.colLineValue'), align: 'right', cell: l => <TitleCell title={xaf(l.line_value_xaf)} sub={t('commissions.labels.units', { count: Number(l.quantity), quantity: num(l.quantity) })} /> },
              { header: t('users.earnings.colRate'), cell: l => E.rateLabel(l.basis, l.rate) },
              { header: t('users.earnings.colCommission'), align: 'right', cell: l => <TitleCell title={<b>{xaf(l.commission_xaf)}</b>} sub={l.reversed_xaf ? t('users.earnings.reversed', { amount: xaf(l.reversed_xaf) }) : undefined} /> },
            ]} />
          ) : !lines.loading && <p className="muted">{t('users.earnings.linesEmpty')}</p>}
          <Pager {...lines.pager} />
        </Panel>
      )}
      {view === 'targets' && (
        <Panel title={t('users.earnings.targetsTitle')} icon={<Target size={19} />} action={<button className="btn gold sm" onClick={() => setAdding(true)}><Plus size={15} />{t('users.earnings.newTarget')}</button>}>
          {targets.items.length ? <TargetsTable rows={targets.items} /> : !targets.loading && <p className="muted">{t('users.earnings.targetsEmpty')}</p>}
          <Pager {...targets.pager} />
        </Panel>
      )}
      {view === 'statements' && (
        <Panel title={t('users.earnings.statementsTitle')} icon={<Wallet size={19} />}>
          {statements.items.length ? <StatementsTable rows={statements.items} byPeriod /> : !statements.loading && <p className="muted">{t('users.earnings.statementsEmpty')}</p>}
          <Pager {...statements.pager} />
        </Panel>
      )}
      {view === 'adjustments' && <AdjustmentsTab sellerId={user.id} />}
      {view === 'payouts' && (
        <>
          <StatRow>
            <StatCard tone="purple" icon={<Wallet size={20} />} value={xaf(balance.data?.owed_xaf ?? 0)} label={t('users.earnings.earnedFinal')} />
            <StatCard tone="green" icon={<HandCoins size={20} />} value={xaf(balance.data?.paid_xaf ?? 0)} label={t('users.earnings.paid')} />
            <StatCard tone="blue" icon={<Scale size={20} />} value={xaf(balance.data?.pending_xaf ?? 0)} label={t('users.earnings.pendingPaid')} />
            <StatCard tone="amber" icon={<Coins size={20} />} value={xaf(balance.data?.outstanding_xaf ?? 0)} label={t('users.earnings.outstanding')} />
          </StatRow>
          <Panel title={t('users.earnings.numbers')} icon={<Smartphone size={19} />} action={<button className="btn sm" onClick={() => setAddingNumber(true)}><Plus size={15} />{t('users.earnings.addNumber')}</button>}>
            {balance.data?.destinations?.length ? (
              <ul className="check-list">{balance.data.destinations.map(d => (
                <li key={d.id}><span>{P.method(d.provider)} · <b>{d.phone}</b><small className="block">{d.account_name}</small></span><DestinationStatusPill status={d.status} /></li>
              ))}</ul>
            ) : <p className="muted">{t('users.earnings.noNumber')}</p>}
          </Panel>
          <div className="toolbar-end">
            <button className="btn gold sm" disabled={!balance.data?.outstanding_xaf} onClick={() => setPaying(true)}><Plus size={15} />{t('users.earnings.recordPayout')}</button>
          </div>
          <PayoutsList sellerId={user.id} />
        </>
      )}
      {paying && <RecordPayoutModal sellerId={user.id} onClose={() => setPaying(false)} onDone={() => { setPaying(false); balance.reload(); }} />}
      {addingNumber && <DestinationModal sellerId={user.id} onClose={() => setAddingNumber(false)} onDone={() => { setAddingNumber(false); balance.reload(); }} />}
      {adding && <TargetModal sellerId={user.id} onClose={() => setAdding(false)} onDone={() => { setAdding(false); targets.reload(); summary.reload(); }} />}
    </>
  );
}
