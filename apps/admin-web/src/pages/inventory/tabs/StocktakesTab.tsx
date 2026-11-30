import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { stocktakesApi } from '../../../api/services';
import { DataTable, ErrorNote, FilterBar, Pager, Panel, SelectFilter, TitleCell, ListState } from '../../../components/ui';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { dateTime, num } from '../../../utils/format';
import { inventoryLabels } from '../../../i18n/labels';
import type { StocktakeStatus } from '../../../types/models';
import { StocktakeStatusPill } from '../InventoryBadges';

export function StocktakesTab({ version }: { version: number }) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const nav = useNavigate();
  const [status, setStatus] = useState('');
  const { data, items, error, loading, reload, pager } = usePagedQuery(
    (page, size) => stocktakesApi.list({ status: (status || undefined) as StocktakeStatus | undefined, page, size }), [status, version]);
  return (
    <Panel>
      <FilterBar>
        <SelectFilter label={t('inventory.stocktakes.status')} value={status} onChange={setStatus} allLabel={t('inventory.stocktakes.allStatuses')}
          options={Object.entries(L.stocktakeStatus).map(([k, [l]]) => [k, l])} />
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('inventory.stocktakes.emptyTitle'), text: t('inventory.stocktakes.emptyText') }}>
        <DataTable rows={items} rowKey={s => s.id} onRowClick={s => nav(`/inventory/stocktakes/${s.id}`)} columns={[
          { header: t('inventory.stocktakes.started'), cell: s => <TitleCell title={dateTime(s.created_at)} sub={s.created_by_name ?? undefined} /> },
          { header: t('inventory.stocktakes.location'), cell: s => <TitleCell title={s.location_name} sub={s.note ?? undefined} /> },
          { header: t('inventory.stocktakes.progress'), align: 'right', cell: s => `${num(s.counted_count)} / ${num(s.line_count)}` },
          { header: t('inventory.stocktakes.differences'), align: 'right', cell: s => <span className={s.variance_count ? 'warn' : ''}>{num(s.variance_count)}</span> },
          { header: t('inventory.stocktakes.status2'), cell: s => <TitleCell title={<StocktakeStatusPill status={s.status} />} sub={s.decision_note ?? undefined} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
