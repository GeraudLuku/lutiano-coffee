import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity, ArrowRight, BarChart3, Boxes, Clock, HandCoins, Handshake, Package, PieChart, ShoppingCart, Star, Store, TriangleAlert, Users, Wallet } from 'lucide-react';
import { dashboardApi, type DashboardRange } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Kpi, KpiRow, Loading, Panel, StatCard, StatRow } from '../../components/ui';
import { SalesChart } from '../../components/charts/SalesChart';
import { Donut } from '../../components/charts/Donut';
import { PagedActivity } from '../../components/domain';
import { date, deltaPct, num, xaf } from '../../utils/format';
import { CHANNEL_COLOR } from '../../utils/labels';
import { paymentName } from '../../i18n/labels';
import { useSharedLabels } from '../../i18n/shared';
import { QuickActions } from './QuickActions';
import { InventoryAlerts } from './InventoryAlerts';
import { RecentTransactions } from './RecentTransactions';
import { AttentionList } from './AttentionList';
import { PeriodPicker } from './PeriodPicker';
import { TopProducts } from './TopProducts';
import { TopSellers } from './TopSellers';
import { PaymentMethods } from './PaymentMethods';
import { InactiveSellers } from './InactiveSellers';
import { rangeDates, rangeFromParams, salesLink } from './period';
import { OPERATION_TYPES as CHANNELS } from '../../utils/codes';

/** A01 Dashboard. The period lives in the URL so links and the back button keep it; every figure links to its records. */
export function DashboardPage() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const { session } = useAuth();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const range = rangeFromParams(params);
  const key = 'from' in range ? `${range.from}_${range.to}` : `d${range.days}`;
  const { data, error, loading, reload } = useLoad(() => dashboardApi.get(range), [key]);
  const finance = data?.finance;
  const firstName = session!.user.full_name.split(' ')[0];
  const dates = data ? { from: data.from, to: data.to } : rangeDates(range);
  const setRange = (r: DashboardRange) => setParams('from' in r ? { from: r.from, to: r.to } : { days: String(r.days) });
  const k = 'dashboard.kpi';

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t('dashboard.title')}</h1>
          <p className="welcome">{t('dashboard.welcome', { name: firstName })}</p>
          {data && <p>{t('dashboard.range', { from: date(`${data.from}T12:00:00Z`), to: date(`${data.to}T12:00:00Z`), count: data.days })}</p>}
        </div>
        <div className="header-actions"><PeriodPicker range={range} onChange={setRange} /></div>
      </div>
      <ErrorNote error={error} retry={reload} />
      {loading && !data ? <Loading /> : data && (
        <>
          <KpiRow>
            <Kpi tone="navy" icon={<ShoppingCart />} value={num(data.current.sales)} label={t(`${k}.totalSales`)} to={salesLink(dates)}
              delta={deltaPct(data.current.sales, data.previous.sales)}
              foot={<><span>{t(`${k}.itemsSold`)}</span><b>{num(data.current.items)}</b></>} />
            <Kpi tone="gold" icon={<Wallet />} value={xaf(data.current.revenue_xaf)} label={finance ? t(`${k}.paymentsReceived`) : t(`${k}.totalRevenue`)} to={salesLink(dates)}
              delta={deltaPct(data.current.revenue_xaf, data.previous.revenue_xaf)}
              foot={<span>{data.paymentMix.map(r => `${paymentName(t, r.payment_method)} ${xaf(r.revenue_xaf)}`).join(' · ') || t(`${k}.noPayments`)}</span>} />
            {finance ? (
              <>
                <Kpi tone="teal" icon={<Users />} value={num(finance.customers)} label={t(`${k}.customers`)} to="/loyalty?tab=members"
                  foot={<><span>{t(`${k}.newCustomers`)}</span><b>{num(finance.new_customers)}</b></>} />
                <Kpi tone="purple" icon={<Star />} value={num(finance.points_earned)} label={t(`${k}.loyaltyPoints`)} to="/loyalty"
                  foot={<><span>{t(`${k}.pointsRedeemed`)}</span><b>{num(finance.points_redeemed)}</b></>} />
              </>
            ) : (
              <>
                <Kpi tone="blue" icon={<Package />} value={num(data.current.items)} label={t(`${k}.itemsSoldCard`)} to={salesLink(dates)} delta={deltaPct(data.current.items, data.previous.items)} />
                <Kpi tone="purple" icon={<Store />} value={num(data.activeOperations)} label={t(`${k}.activeLocations`)} to="/locations" />
              </>
            )}
          </KpiRow>

          <StatRow five>
            <StatCard tone="blue" icon={<Boxes size={20} />} value={xaf(data.inventoryValueXaf)} label={t('dashboard.stats.inventoryValue')} />
            <StatCard tone="red" icon={<TriangleAlert size={20} />} value={num(data.lowStockItems)} label={t('dashboard.stats.lowStock')} />
            {finance && (
              <>
                <StatCard tone="green" icon={<Handshake size={20} />} value={xaf(finance.commissions_xaf)} label={t('dashboard.stats.commissions')} />
                <StatCard tone="purple" icon={<HandCoins size={20} />} value={xaf(finance.payouts_paid_xaf)} label={t('dashboard.stats.payoutsPaid')} />
                <StatCard tone="amber" icon={<Clock size={20} />} value={xaf(finance.payouts_outstanding_xaf)} label={t('dashboard.stats.payoutsOutstanding')} />
              </>
            )}
          </StatRow>

          <div className="grid-dash">
            <Panel title={t('dashboard.trend.title')} icon={<BarChart3 size={19} />} action={<Link className="link" to={salesLink(dates)}>{t('dashboard.trend.viewSales')} <ArrowRight size={15} /></Link>}>
              {data.current.sales === 0 ? <p className="muted pad">{t('dashboard.trend.noSales')}</p>
                : <SalesChart data={data.salesByDay} onSelect={d => nav(salesLink({ from: d, to: d }))} />}
            </Panel>
            <Panel title={t('dashboard.channel.title')} icon={<PieChart size={19} />}>
              <Donut centre={num(data.current.sales)} label={t('dashboard.channel.legend')} segments={CHANNELS.map(c => ({
                label: S.operationType(c), color: CHANNEL_COLOR[c], value: Number(data.salesByChannel.find(x => x.channel === c)?.sales ?? 0),
                to: salesLink(dates, { channel: c }),
              }))} />
            </Panel>
            <PaymentMethods rows={data.paymentMix} dates={dates} />
          </div>

          <div className="grid-dash-bottom">
            <RecentTransactions />
            <InventoryAlerts />
            <QuickActions />
          </div>

          <div className="grid-3">
            <TopProducts rows={data.topProducts} totalRevenue={Number(data.current.revenue_xaf)} />
            <TopSellers rows={data.topSellers} dates={dates} />
            <Panel title={t('dashboard.attention.title')} icon={<Activity size={19} />}>
              <AttentionList attention={data.attention} openShifts={data.openShifts} inactiveSellers={data.inactiveSellers.length} />
            </Panel>
          </div>

          <div className="grid-2 grid-start">
            <Panel title={t('dashboard.activities.title')} icon={<Clock size={19} />} action={<Link className="link" to="/settings?tab=audit">{t('dashboard.activities.viewAll')} <ArrowRight size={15} /></Link>}>
              <PagedActivity showModule />
            </Panel>
            <div id="inactive-sellers"><InactiveSellers rows={data.inactiveSellers} days={data.inactivityDays} /></div>
          </div>
        </>
      )}
    </>
  );
}
