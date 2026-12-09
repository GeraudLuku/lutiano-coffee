import { useTranslation } from 'react-i18next';
import { Award } from 'lucide-react';
import { DataTable, ErrorNote, Loading, Note, Panel } from '../../components/ui';
import { useEarningsLabels } from '../../i18n/shared';
import { num, xaf } from '../../utils/format';
import { useAllTargets } from './useAllTargets';

/** How bonuses are configured today: each target carries its own bonus, a fixed amount or an amount per unit, paid only when it is reached. */
export function BonusTab() {
  const { t } = useTranslation();
  const E = useEarningsLabels();
  const { data, error, loading, reload } = useAllTargets();
  if (loading && !data) return <Loading />;
  if (!data) return <ErrorNote error={error} retry={reload} />;
  const groups = new Map<string, { label: string; targets: number; reached: number; earned: number }>();
  for (const x of data) {
    const key = E.bonusLabel(x), g = groups.get(key) ?? { label: key, targets: 0, reached: 0, earned: 0 };
    g.targets += 1; g.reached += x.reached ? 1 : 0; g.earned += x.bonus_earned;
    groups.set(key, g);
  }
  return (
    <Panel title={t('targets.bonus.title')} icon={<Award size={19} />}>
      <Note>{t('targets.bonus.note')}</Note>
      <DataTable rows={[...groups.values()]} rowKey={g => g.label} columns={[
        { header: t('targets.bonus.colBonus'), cell: g => <b>{g.label}</b> },
        { header: t('targets.bonus.colActive'), align: 'right', cell: g => num(g.targets) },
        { header: t('targets.bonus.colReached'), align: 'right', cell: g => num(g.reached) },
        { header: t('targets.bonus.colEarned'), align: 'right', cell: g => xaf(g.earned) },
      ]} />
    </Panel>
  );
}
