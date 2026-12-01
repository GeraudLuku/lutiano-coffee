import { useTranslation } from 'react-i18next';
import { Layers } from 'lucide-react';
import { inventoryApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ErrorNote, ListState, Pager, Panel } from '../../components/ui';
import { ProductStockTable } from '../../components/domain';

/** One location's stock, a page at a time (the server pages it). */
export function LocationStockTab({ operationId }: { operationId: string }) {
  const { t } = useTranslation();
  const { items, pager, data, error, loading, reload } = usePagedQuery((page, size) => inventoryApi.locationPage(operationId, { page, size }), [operationId]);
  return (
    <Panel title={t('locations.detail.stockAtLocation')} icon={<Layers size={19} />}>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('ui.stock.noneHere') }}>
        <ProductStockTable rows={items} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
