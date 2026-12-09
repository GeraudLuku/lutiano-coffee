import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserX } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { DataTable, Pager, Panel, Pill, TitleCell } from '../../components/ui';
import { usePaged } from '../../hooks/usePaged';
import { ago, date } from '../../utils/format';
import type { DashboardData } from '../../types/models';

/** Inactivity review flags: active sellers with no sale recently. Managers decide; nobody is deactivated automatically. */
export function InactiveSellers({ rows, days }: { rows: DashboardData['inactiveSellers']; days: number }) {
  const { t } = useTranslation();
  const { can } = useAuth();
  const i = 'dashboard.inactive';
  // 5 per page, like the other lists; the dashboard already holds the full list, so this is client-side
  const { items, pager } = usePaged(rows, 5);
  return (
    <Panel title={t(`${i}.title`, { count: rows.length })} icon={<UserX size={19} />}>
      <p className="muted small">{t(`${i}.note`, { days })}</p>
      {!rows.length ? <p className="muted pad">{t(`${i}.everySold`, { days })}</p> : (
        <DataTable rows={items} rowKey={s => s.seller_id} columns={[
          { header: t(`${i}.colSeller`), cell: s => <TitleCell title={can('ADMIN') ? <Link className="link" to={`/users/${s.seller_id}`}>{s.seller_name}</Link> : s.seller_name} sub={t(`${i}.since`, { date: date(s.created_at) })} /> },
          { header: t(`${i}.lastSale`), cell: s => (s.last_sale_at ? ago(s.last_sale_at) : <Pill tone="amber">{t(`${i}.neverSold`)}</Pill>) },
          { header: t(`${i}.lastSignIn`), cell: s => (s.last_login_at ? ago(s.last_login_at) : t(`${i}.never`)) },
          { header: t(`${i}.activeLocations`), align: 'right', cell: s => (s.active_operations ? s.active_operations : <Pill tone="red">{t(`${i}.noneAssigned`)}</Pill>) },
        ]} />
      )}
      <Pager {...pager} />
    </Panel>
  );
}
