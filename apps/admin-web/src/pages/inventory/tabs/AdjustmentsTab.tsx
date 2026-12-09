import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adjustmentsApi } from '../../../api/services';
import { DataTable, ErrorNote, FilterBar, Pager, Panel, SelectFilter, TitleCell, ListState } from '../../../components/ui';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { dateTime } from '../../../utils/format';
import { CENTRAL } from '../../../utils/inventoryLabels';
import { inventoryLabels } from '../../../i18n/labels';
import type { AdjustmentStatus, Operation } from '../../../types/models';
import { AdjustmentActions } from '../ApprovalButtons';
import { AdjustmentStatusPill, Delta } from '../InventoryBadges';
import type { InventoryActions } from '../useInventoryActions';

export function AdjustmentsTab({ operations, actions, version }: { operations: Operation[]; actions: InventoryActions; version: number }) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const [status, setStatus] = useState('');
  const [location, setLocation] = useState('');
  const { data, items, error, loading, reload, pager } = usePagedQuery(
    (page, size) => adjustmentsApi.list({ status: (status || undefined) as AdjustmentStatus | undefined, location: location || undefined, page, size }), [status, location, version]);
  return (
    <Panel>
      <FilterBar>
        <SelectFilter label={t('inventory.adjustments.status')} value={status} onChange={setStatus} allLabel={t('inventory.adjustments.allStatuses')}
          options={Object.entries(L.adjustmentStatus).map(([k, [l]]) => [k, l])} />
        <SelectFilter label={t('inventory.adjustments.location')} value={location} onChange={setLocation} allLabel={t('inventory.adjustments.allLocations')}
          options={[[CENTRAL, t('inventory.adjustments.centralStock')], ...operations.map(o => [o.id, o.name] as [string, string])]} />
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('inventory.adjustments.emptyTitle'), text: t('inventory.adjustments.emptyText') }}>
        <DataTable rows={items} rowKey={a => a.id} columns={[
          { header: t('inventory.adjustments.requested'), cell: a => <TitleCell title={dateTime(a.created_at)} sub={a.requested_by_name ?? undefined} /> },
          { header: t('inventory.adjustments.location2'), cell: a => a.location_name },
          { header: t('inventory.adjustments.product'), cell: a => <TitleCell title={a.product_name} sub={a.sku} /> },
          { header: t('inventory.adjustments.change'), align: 'right', cell: a => <Delta value={a.quantity_delta} /> },
          { header: t('inventory.adjustments.reason'), cell: a => <TitleCell title={L.adjustmentReason(a.reason)} sub={a.note} /> },
          { header: t('inventory.adjustments.status2'), cell: a => <TitleCell title={<AdjustmentStatusPill status={a.status} />} sub={[a.decided_by_name, a.decision_note].filter(Boolean).join(': ') || undefined} /> },
          { header: '', align: 'right', cell: a => <AdjustmentActions a={a} actions={actions} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
