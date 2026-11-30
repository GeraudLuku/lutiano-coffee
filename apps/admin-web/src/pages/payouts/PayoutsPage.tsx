import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock, HandCoins, Hourglass, Smartphone } from 'lucide-react';
import { payoutsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, PageHeader, StatCard, StatRow, Tabs } from '../../components/ui';
import { num, xaf } from '../../utils/format';
import { BalancesTab } from './BalancesTab';
import { DestinationsTab } from './DestinationsTab';
import { PayoutsList } from './PayoutsList';
import { SettingsTab } from './SettingsTab';

const TAB_KEYS = ['balances', 'payouts', 'numbers', 'settings'] as const;

/** A12 Payouts: what sellers are owed, payouts recorded outside LUTIANO, their numbers and the approval rule. */
export function PayoutsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTabParam(TAB_KEYS, 'balances');
  const overview = useLoad(() => payoutsApi.overview(), []);
  const o = overview.data;
  return (
    <>
      <PageHeader title={t('payouts.page.title')} subtitle={t('payouts.page.subtitle')} crumbs={[[t('payouts.page.title')]]} />
      <ErrorNote error={overview.error} retry={overview.reload} />
      <StatRow five>
        <StatCard tone="amber" icon={<HandCoins size={20} />} value={xaf(o?.outstanding_xaf ?? 0)} label={t('payouts.page.outstanding', { count: Number(o?.sellers_with_balance ?? 0) })} />
        <StatCard tone="purple" icon={<Clock size={20} />} value={num((o?.approval_count ?? 0) + (o?.reversal_count ?? 0))}
          label={t('payouts.page.toApprove', { payouts: num(o?.approval_count ?? 0), amount: xaf(o?.approval_xaf ?? 0), reversals: num(o?.reversal_count ?? 0) })} />
        <StatCard tone="blue" icon={<Hourglass size={20} />} value={num(o?.to_pay_count ?? 0)} label={t('payouts.page.approvedToPay', { amount: xaf(o?.to_pay_xaf ?? 0) })} />
        <StatCard tone="green" icon={<CheckCircle2 size={20} />} value={xaf(o?.paid_month_xaf ?? 0)} label={t('payouts.page.paidMonth')} />
        <StatCard tone="blue" icon={<Smartphone size={20} />} value={num(o?.destinations_pending ?? 0)} label={t('payouts.page.numbersToVerify')} />
      </StatRow>
      <Tabs value={tab} onChange={setTab} tabs={[
        ['balances', t('payouts.page.balances')], ['payouts', t('payouts.page.payouts')],
        ['numbers', t('payouts.page.numbers')], ['settings', t('payouts.page.settings')],
      ]} />
      {tab === 'balances' && <BalancesTab onChanged={overview.reload} />}
      {tab === 'payouts' && <PayoutsList />}
      {tab === 'numbers' && <DestinationsTab onChanged={overview.reload} />}
      {tab === 'settings' && <SettingsTab onChanged={overview.reload} />}
    </>
  );
}
