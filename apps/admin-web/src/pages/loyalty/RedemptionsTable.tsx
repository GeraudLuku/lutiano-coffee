import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Undo2 } from 'lucide-react';
import { DataTable, LabelPill, TitleCell } from '../../components/ui';
import { useLoyaltyLabels } from '../../i18n/shared';
import { dateTime } from '../../utils/format';
import type { Redemption, RewardType } from '../../types/models';
import { REWARD_TYPES } from '../../utils/codes';

export function RedemptionsTable({ rows, withCustomer, onReverse }: { rows: Redemption[]; withCustomer?: boolean; onReverse?: (id: string) => void }) {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const rewardMap = Object.fromEntries(REWARD_TYPES.map(k => [k, L.rewardType(k)])) as Record<RewardType, [string, string]>;
  const statusMap: Record<'COMPLETED' | 'REVERSED', [string, string]> = { COMPLETED: [t('loyalty.table.completed'), 'green'], REVERSED: [t('loyalty.table.reversed'), 'grey'] };
  return (
    <DataTable rows={rows} rowKey={x => x.id} columns={[
      { header: t('loyalty.redemptions.colRedemption'), cell: x => <TitleCell title={x.reference} sub={dateTime(x.created_at)} /> },
      ...(withCustomer ? [{ header: t('loyalty.table.colMember'), cell: (x: Redemption) => <Link className="link" to={`/loyalty/members/${x.customer_id}`}>{x.customer_name}</Link> }] : []),
      { header: t('loyalty.table.colReward'), cell: x => <TitleCell title={x.reward_name} sub={<LabelPill map={rewardMap} value={x.reward_type} />} /> },
      { header: t('loyalty.table.colPoints'), align: 'right', cell: x => <b>{L.pts(x.points)}</b> },
      { header: t('loyalty.table.colStockFrom'), cell: x => x.operation_name ?? '—' },
      { header: t('loyalty.table.colBy'), cell: x => x.created_by_name },
      { header: t('loyalty.table.colStatus'), cell: x => <TitleCell title={<LabelPill map={statusMap} value={x.status as 'COMPLETED' | 'REVERSED'} />}
          sub={x.reversed_at ? `${x.reversed_by_name ?? ''} ${dateTime(x.reversed_at)} · ${x.reversal_reason ?? ''}` : undefined} /> },
      ...(onReverse ? [{ header: '', cell: (x: Redemption) => (x.status === 'COMPLETED'
        ? <button className="btn sm" onClick={() => onReverse(x.id)}><Undo2 size={14} />{t('loyalty.table.reverseButton')}</button> : null) }] : []),
    ]} />
  );
}
