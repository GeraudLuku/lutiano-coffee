import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable, LabelPill, LevelBar, TitleCell } from '../../components/ui';
import { useEarningsLabels } from '../../i18n/shared';
import { date, xaf } from '../../utils/format';
import type { SellerTarget } from '../../types/models';

const STATE_TONE: Record<string, string> = { CURRENT: 'blue', UPCOMING: 'grey', ENDED: 'navy', CANCELLED: 'grey' };

/** Targets with live progress; `withSeller` adds the seller column (programme-wide list). */
export function TargetsTable({ rows, withSeller, actions }: { rows: SellerTarget[]; withSeller?: boolean; actions?: (t: SellerTarget) => React.ReactNode }) {
  const { t } = useTranslation();
  const E = useEarningsLabels();
  const stateMap: Record<'CURRENT' | 'UPCOMING' | 'ENDED' | 'CANCELLED', [string, string]> = {
    CURRENT: [E.targetState('CURRENT'), STATE_TONE.CURRENT!], UPCOMING: [E.targetState('UPCOMING'), STATE_TONE.UPCOMING!],
    ENDED: [E.targetState('ENDED'), STATE_TONE.ENDED!], CANCELLED: [E.targetState('CANCELLED'), STATE_TONE.CANCELLED!],
  };
  return (
    <DataTable rows={rows} rowKey={x => x.id} columns={[
      ...(withSeller ? [{ header: t('targets.table.colSeller'), cell: (x: SellerTarget) => <Link className="link" to={`/users/${x.seller_id}?tab=earnings`}>{x.seller_name}</Link> }] : []),
      { header: t('targets.table.colTarget'), cell: x => <TitleCell title={x.name} sub={`${E.metricLabel(x.metric)}${x.product_name ? ` · ${x.product_name}` : ''}`} /> },
      { header: t('targets.table.colPeriod'), cell: x => <TitleCell title={E.periodType(x.period_type)} sub={x.starts_on === x.ends_on ? date(x.starts_on) : `${date(x.starts_on)} – ${date(x.ends_on)}`} /> },
      { header: t('targets.table.colProgress'), cell: x => (
        <div className="target-progress">
          <span>{t('targets.table.ofGoal', { achieved: E.targetAmount(x, x.achieved), goal: E.targetAmount(x, x.target_value) })}</span>
          <LevelBar value={x.achieved} max={x.target_value} tone={x.reached ? 'green' : x.state === 'ENDED' ? 'red' : 'amber'} />
          <small>{x.progress_pct}%</small>
        </div>
      ) },
      { header: t('targets.table.colBonus'), cell: x => <TitleCell title={E.bonusLabel(x)} sub={x.bonus_reversed ? t('targets.table.reversed') : x.bonus_paid_xaf != null ? t('targets.table.finalised', { amount: xaf(x.bonus_paid_xaf) }) : x.reached ? t('targets.table.earned', { amount: xaf(x.bonus_earned) }) : t('targets.table.notReached')} /> },
      { header: t('targets.table.colStatus'), cell: x => <LabelPill map={stateMap} value={x.status === 'CANCELLED' ? 'CANCELLED' : x.state} /> },
      ...(actions ? [{ header: '', cell: actions }] : []),
    ]} />
  );
}
