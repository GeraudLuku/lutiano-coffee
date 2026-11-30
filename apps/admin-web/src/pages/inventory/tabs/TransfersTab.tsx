import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { transfersApi } from '../../../api/services';
import { DataTable, ErrorNote, FilterBar, Pager, Panel, SelectFilter, TitleCell, ListState } from '../../../components/ui';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { dateTime, num } from '../../../utils/format';
import { inventoryLabels } from '../../../i18n/labels';
import type { Allocation, Operation, TransferStatus } from '../../../types/models';
import { TransferActions } from '../ApprovalButtons';
import { TransferStatusPill } from '../InventoryBadges';
import type { InventoryActions } from '../useInventoryActions';

/** Every transfer with its full trail (requested → approved → dispatched → received). */
export function TransfersTab({ operations, actions, version, onConfirm }: {
  operations: Operation[]; actions: InventoryActions; version: number; onConfirm: (t: Allocation) => void;
}) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const [status, setStatus] = useState('');
  const [op, setOp] = useState('');
  const { data, items, error, loading, reload, pager } = usePagedQuery(
    (page, size) => transfersApi.list({ status: (status || undefined) as TransferStatus | undefined, operationId: op || undefined, page, size }), [status, op, version]);
  return (
    <Panel>
      <FilterBar>
        <SelectFilter label={t('inventory.transfers.status')} value={status} onChange={setStatus} allLabel={t('inventory.transfers.allStatuses')}
          options={Object.entries(L.transferStatus).map(([k, [l]]) => [k, l])} />
        <SelectFilter label={t('inventory.transfers.salesLocation')} value={op} onChange={setOp} allLabel={t('inventory.transfers.allLocations')} options={operations.map(o => [o.id, o.name])} />
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('inventory.transfers.emptyTitle') }}>
        <DataTable rows={items} rowKey={x => x.id} columns={[
          { header: t('inventory.transfers.requested'), cell: x => <TitleCell title={dateTime(x.created_at)} sub={x.created_by_name ?? undefined} /> },
          { header: t('inventory.transfers.product'), cell: x => <TitleCell title={x.product_name} sub={x.request_note ?? x.sku} /> },
          { header: t('inventory.transfers.to'), cell: x => <Link className="link" to={`/locations/${x.operation_id}`}>{x.operation_name}</Link> },
          { header: t('inventory.transfers.sent'), align: 'right', cell: x => num(x.sent_quantity) },
          { header: t('inventory.transfers.received'), align: 'right', cell: x => (x.received_quantity == null ? '—' : <span className={x.received_quantity !== x.sent_quantity ? 'warn' : ''}>{num(x.received_quantity)}</span>) },
          { header: t('inventory.transfers.status2'), cell: x => <TitleCell title={<TransferStatusPill status={x.status} />} sub={trail(x, t)} /> },
          { header: '', align: 'right', cell: x => x.status === 'IN_TRANSIT'
            ? <button className="btn sm" onClick={() => onConfirm(x)}>{t('inventory.transfers.confirmReceipt')}</button>
            : <TransferActions t={x} actions={actions} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}

/** Who did the latest step, e.g. "Approved by Inventory Manager". */
function trail(x: Allocation, t: TFunction): string | undefined {
  switch (x.status) {
    case 'APPROVED': return x.approved_by_name ? t('inventory.transfers.by', { name: x.approved_by_name }) : undefined;
    case 'IN_TRANSIT': return x.dispatched_by_name ? t('inventory.transfers.dispatchedBy', { name: x.dispatched_by_name }) : undefined;
    case 'RECEIVED': return x.confirmed_by_name ? t('inventory.transfers.confirmedBy', { name: x.confirmed_by_name }) : undefined;
    case 'REJECTED': case 'CANCELLED': return [x.closed_by_name, x.decision_note].filter(Boolean).join(': ') || undefined;
    default: return undefined;
  }
}
