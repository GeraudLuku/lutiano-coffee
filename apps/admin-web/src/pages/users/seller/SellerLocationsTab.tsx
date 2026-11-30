import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { History, Layers, Plus, Store, Truck } from 'lucide-react';
import { DataTable, Empty, ErrorNote, Pager, Panel, Pill, TitleCell } from '../../../components/ui';
import { staffApi } from '../../../api/services';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { StatusPill, StockPill, TypePill } from '../../../components/domain';
import { useSharedLabels } from '../../../i18n/shared';
import { dateTime, num } from '../../../utils/format';
import { SELLER_ROLE_CHANNEL } from '../../../utils/labels';
import type { StaffDetail } from '../../../types/models';
import { TransferStatusPill } from '../../inventory/InventoryBadges';

/** Current assignments, assignment history, stock held at the seller's locations and deliveries on the way. */
export function SellerLocationsTab({ user, busy, onAssign, onRemove }: {
  user: StaffDetail; busy: boolean; onAssign: () => void; onRemove: (operationId: string) => void;
}) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const history = usePagedQuery((page, size) => staffApi.assignmentHistory(user.id, { page, size }), [user.id, user.operations.length]);
  const channel = user.seller_role ? SELLER_ROLE_CHANNEL[user.seller_role] : null;
  return (
    <div className="stack">
      <Panel title={t('users.locations.assigned')} icon={<Store size={19} />}
        action={user.active && <button className="btn gold sm" onClick={onAssign}><Plus size={16} />{t('users.locations.assign')}</button>}>
        {channel && <p className="muted small">{t('users.locations.channelNote', { type: S.operationType(channel) })}</p>}
        {user.operations.length === 0 ? <Empty title={t('users.locations.emptyTitle')} text={t('users.locations.emptyText')} /> : (
          <DataTable rows={user.operations} rowKey={o => o.id} columns={[
            { header: t('users.locations.colLocation'), cell: o => <TitleCell title={<Link className="link" to={`/locations/${o.id}`}>{o.name}</Link>} sub={o.code} /> },
            { header: t('users.locations.colType'), cell: o => <>{<TypePill type={o.type} />}{!o.channel_matches && <Pill tone="red">{t('users.locations.notChannel')}</Pill>}</> },
            { header: t('users.locations.colStatus'), cell: o => <StatusPill active={o.active} /> },
            { header: '', align: 'right', cell: o => <button className="btn sm" disabled={busy} onClick={() => onRemove(o.id)}>{t('users.locations.remove')}</button> },
          ]} />
        )}
      </Panel>
      <div className="grid-2">
        <Panel title={t('users.locations.stockTitle')} icon={<Layers size={19} />}>
          {!user.assignedStock?.length ? <p className="muted pad">{t('users.locations.stockEmpty')}</p> : (
            <DataTable rows={user.assignedStock} rowKey={s => s.operation_id + s.product_id} columns={[
              { header: t('users.locations.colLocation'), cell: s => s.operation_name },
              { header: t('users.locations.colProduct'), cell: s => <TitleCell title={s.product_name} sub={s.sku} /> },
              { header: t('users.locations.colAvailable'), align: 'right', cell: s => num(s.quantity) },
              { header: t('users.locations.colStockStatus'), cell: s => <StockPill quantity={s.quantity} threshold={s.low_stock_threshold} /> },
            ]} />
          )}
        </Panel>
        <Panel title={t('users.locations.incomingTitle')} icon={<Truck size={19} />} action={<Link className="link" to="/inventory?tab=transfers">{t('users.locations.transfers')}</Link>}>
          {!user.incomingStock?.length ? <p className="muted pad">{t('users.locations.incomingEmpty')}</p> : (
            <DataTable rows={user.incomingStock} rowKey={x => x.id} columns={[
              { header: t('users.locations.colRequested'), cell: x => dateTime(x.created_at) },
              { header: t('users.locations.colProduct'), cell: x => <TitleCell title={x.product_name} sub={x.operation_name} /> },
              { header: t('users.locations.colQty'), align: 'right', cell: x => num(x.sent_quantity) },
              { header: t('users.locations.colStockStatus'), cell: x => <TransferStatusPill status={x.status} /> },
            ]} />
          )}
        </Panel>
      </div>
      <Panel title={t('users.locations.historyTitle')} icon={<History size={19} />}>
        <ErrorNote error={history.error} retry={history.reload} />
        {!history.items.length ? !history.loading && <p className="muted pad">{t('users.locations.historyEmpty')}</p> : (
          <DataTable rows={history.items} rowKey={h => h.id} columns={[
            { header: t('users.locations.colWhen'), cell: h => dateTime(h.created_at) },
            { header: t('users.locations.colChange'), cell: h => (h.action === 'ASSIGNED' ? <Pill tone="green">{t('users.locations.assigned')}</Pill> : <Pill tone="grey">{t('users.locations.removed')}</Pill>) },
            { header: t('users.locations.colLocation'), cell: h => <TitleCell title={h.operation_name} sub={h.operation_code} /> },
            { header: t('users.locations.colBy'), cell: h => <TitleCell title={h.actor_name ?? t('users.locations.system')} sub={h.note ?? undefined} /> },
          ]} />
        )}
        <Pager {...history.pager} />
      </Panel>
    </div>
  );
}
