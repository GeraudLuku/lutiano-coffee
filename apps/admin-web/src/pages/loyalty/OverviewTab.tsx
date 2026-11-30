import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Gift, Layers, Star, Users } from 'lucide-react';
import { loyaltyApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { Empty, ErrorNote, Kpi, KpiRow, Loading, Pager, Panel } from '../../components/ui';
import { Donut } from '../../components/charts/Donut';
import { LinesChart } from '../../components/charts/LinesChart';
import { doualaDate, num, xaf } from '../../utils/format';
import { useLoyaltyLabels } from '../../i18n/shared';
import { LedgerTable } from './LedgerTable';

const COLORS = ['#F5B800', '#1F4FD1', '#6B2FA3', '#12805C'];

/** Every day between from and to, with zeros where nothing happened. */
function fillDays(from: string, to: string, rows: { day: string; earned: number; redeemed: number }[]) {
  const byDay = new Map(rows.map(r => [String(r.day).slice(0, 10), r]));
  const out: { date: string; earned: number; redeemed: number }[] = [];
  for (let d = new Date(`${from}T12:00:00Z`); d <= new Date(`${to}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10), r = byDay.get(k);
    out.push({ date: k, earned: Number(r?.earned ?? 0), redeemed: Number(r?.redeemed ?? 0) });
  }
  return out;
}

/** Design 8.1 Loyalty Overview (last 30 days). */
export function OverviewTab() {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const { data: o, error, loading, reload } = useLoad(() => loyaltyApi.overview(doualaDate(-29), doualaDate()), []);
  const recent = usePagedQuery((page, size) => loyaltyApi.ledger({ page, size }), []);
  if (loading && !o) return <Loading />;
  if (!o) return <ErrorNote error={error} retry={reload} />;
  const liability = Number(o.points_balance) * Number(o.point_value_xaf);
  return (
    <>
      <KpiRow>
        <Kpi tone="purple" icon={<Users size={22} />} value={num(o.members)} label={t('loyalty.overview.membersLabel', { active: num(o.active_members) })} to="/loyalty?tab=members" />
        <Kpi tone="gold" icon={<Star size={22} />} value={L.pts(o.points_earned)} label={t('loyalty.overview.pointsEarned')} />
        <Kpi tone="green" icon={<Gift size={22} />} value={L.pts(o.points_redeemed)} label={t('loyalty.overview.redeemedLabel', { count: Number(o.redemptions) })} to="/loyalty?tab=redemptions" />
        <Kpi tone="blue" icon={<Layers size={22} />} value={L.pts(o.points_balance)} label={t('loyalty.overview.liability', { amount: xaf(liability) })} />
      </KpiRow>
      <div className="grid-dash loyalty">
        <Panel title={t('loyalty.overview.activityTitle')}>
          <LinesChart data={fillDays(o.from, o.to, o.daily)} unit={t('loyalty.overview.ptsUnit')} label={t('loyalty.overview.chartLabel')}
            series={[{ key: 'earned', label: t('loyalty.overview.earned'), color: '#F5B800' }, { key: 'redeemed', label: t('loyalty.overview.redeemed'), color: '#6B2FA3' }]} />
        </Panel>
        <Panel title={t('loyalty.overview.tiersTitle')}>
          {o.membersByTier.every(x => !Number(x.members)) ? <Empty title={t('loyalty.overview.noMembers')} /> : (
            <Donut centre={num(o.members)} label={t('loyalty.overview.membersLegend')}
              segments={o.membersByTier.map(x => ({ label: t('loyalty.overview.tierLegend', { name: x.name, count: Number(x.members) }), value: Number(x.members), color: x.color, to: `/loyalty?tab=members&tier=${x.code}` }))} />
          )}
        </Panel>
        <Panel title={t('loyalty.overview.redemptionsTitle')}>
          {o.redemptionsByType.length === 0 ? <Empty title={t('loyalty.overview.noRedemptions')} /> : (
            <Donut centre={L.pts(o.redemptionsByType.reduce((s, r) => s + Number(r.points), 0))} label={t('loyalty.overview.redeemedLegend')}
              segments={o.redemptionsByType.map((r, i) => ({ label: t('loyalty.overview.tierLegend', { name: L.rewardType(r.reward_type)[0], count: Number(r.redemptions) }), value: Number(r.points), color: COLORS[i % COLORS.length] }))} />
          )}
        </Panel>
      </div>
      <Panel title={t('loyalty.overview.recentTitle')} action={<Link className="link" to="/loyalty?tab=activity">{t('loyalty.overview.viewAll')}</Link>}>
        <ErrorNote error={recent.error} retry={recent.reload} />
        {recent.items.length ? <LedgerTable rows={recent.items} withCustomer /> : !recent.loading && <Empty title={t('loyalty.overview.noActivity')} />}
        <Pager {...recent.pager} />
      </Panel>
    </>
  );
}
