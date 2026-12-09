import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award, Gauge, PieChart, Target, Users } from 'lucide-react';
import { ErrorNote, Loading, Panel, StatCard, StatRow, DataTable } from '../../components/ui';
import { Donut } from '../../components/charts/Donut';
import { useEarningsLabels } from '../../i18n/shared';
import { num, xaf } from '../../utils/format';
import type { SellerTarget } from '../../types/models';
import { useAllTargets } from './useAllTargets';

const COLORS: Record<string, string> = { achieved: '#12805c', inProgress: '#1f4fd1', upcoming: '#748197', notAchieved: '#c0392b' };

/** In progress, achieved, or ended without reaching the goal. */
const statusOf = (x: SellerTarget) => (x.reached ? 'achieved' : x.state === 'ENDED' ? 'notAchieved' : x.state === 'UPCOMING' ? 'upcoming' : 'inProgress');

/** Target overview (design 11.1): headline figures, targets by status and the best performers. */
export function TargetsOverview() {
  const { t } = useTranslation();
  const E = useEarningsLabels();
  const { data, error, loading, reload } = useAllTargets();
  if (loading && !data) return <Loading />;
  if (!data) return <ErrorNote error={error} retry={reload} />;
  const avg = data.length ? data.reduce((n, x) => n + Math.min(x.progress_pct, 200), 0) / data.length : 0;
  const bonuses = data.reduce((n, x) => n + x.bonus_earned, 0);
  const sellers = new Set(data.map(x => x.seller_id)).size;
  const counts = Object.keys(COLORS).map(k => ({ label: t(`targets.status.${k}`), color: COLORS[k]!, value: data.filter(x => statusOf(x) === k).length }));
  const top = [...data].sort((a, b) => b.progress_pct - a.progress_pct).slice(0, 5);
  return (
    <>
      <StatRow>
        <StatCard tone="green" icon={<Target size={20} />} value={num(data.length)} label={t('targets.overview.activeTargets')} />
        <StatCard tone="purple" icon={<Gauge size={20} />} value={`${avg.toFixed(1)}%`} label={t('targets.overview.avgAchievement')} />
        <StatCard tone="amber" icon={<Award size={20} />} value={xaf(bonuses)} label={t('targets.overview.bonusesEarned')} />
        <StatCard tone="blue" icon={<Users size={20} />} value={num(sellers)} label={t('targets.overview.sellersWithTargets')} />
      </StatRow>
      <div className="grid-2">
        <Panel title={t('targets.overview.byStatus')} icon={<PieChart size={19} />}>
          {data.length === 0 ? <p className="muted pad">{t('targets.overview.noTargets')}</p> : <Donut large centre={num(data.length)} label={t('targets.overview.targetsLegend')} segments={counts} />}
        </Panel>
        <Panel title={t('targets.overview.topPerformers')} action={<Link className="link" to="/targets?tab=targets">{t('targets.overview.viewAll')}</Link>}>
          <DataTable rows={top} rowKey={x => x.id} columns={[
            { header: t('targets.overview.colSeller'), cell: x => <Link className="link" to={`/users/${x.seller_id}?tab=earnings`}>{x.seller_name}</Link> },
            { header: t('targets.overview.colTarget'), cell: x => x.name },
            { header: t('targets.overview.colGoal'), align: 'right', cell: x => E.targetAmount(x, x.target_value) },
            { header: t('targets.overview.colAchieved'), align: 'right', cell: x => E.targetAmount(x, x.achieved) },
            { header: '%', align: 'right', cell: x => <b>{x.progress_pct.toFixed(1)}%</b> },
            { header: t('targets.overview.colBonus'), align: 'right', cell: x => xaf(x.bonus_earned) },
          ]} />
        </Panel>
      </div>
    </>
  );
}
