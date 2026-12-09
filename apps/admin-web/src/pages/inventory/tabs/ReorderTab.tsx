import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { inventoryApi } from '../../../api/services';
import { DataTable, ErrorNote, Pager, Panel, TitleCell, ListState } from '../../../components/ui';
import { ProductThumb, StockPill } from '../../../components/domain';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { num } from '../../../utils/format';
import type { ReorderAlert } from '../../../types/models';

/** Items at or below their threshold, with what is already on its way and a suggested quantity. */
export function ReorderTab({ version, onRequestTransfer, onRecordReceipt }: {
  version: number; onRequestTransfer: (r: ReorderAlert) => void; onRecordReceipt: (r: ReorderAlert) => void;
}) {
  const { t } = useTranslation();
  const { items, pager, data, error, loading, reload } = usePagedQuery((page, size) => inventoryApi.reorder({ page, size }), [version]);
  return (
    <Panel>
      <p className="muted small">{t('inventory.reorder.note')}</p>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('inventory.reorder.emptyTitle'), text: t('inventory.reorder.emptyText') }}>
        <DataTable rows={items} rowKey={r => `${r.operation_id ?? 'central'}-${r.product_id}`} columns={[
          { header: t('inventory.reorder.location'), cell: r => r.operation_id
            ? <TitleCell title={<Link className="link" to={`/locations/${r.operation_id}`}>{r.operation_name}</Link>} sub={r.operation_code ?? undefined} />
            : <b>{t('inventory.reorder.central')}</b> },
          { header: t('inventory.reorder.product'), cell: r => <TitleCell lead={<ProductThumb url={r.image_url} size={36} />} title={r.name} sub={r.sku} /> },
          { header: t('inventory.reorder.onHand'), align: 'right', cell: r => num(r.quantity) },
          { header: t('inventory.reorder.threshold'), align: 'right', cell: r => num(r.low_stock_threshold) },
          { header: t('inventory.reorder.onWay'), align: 'right', cell: r => (r.operation_id ? num(r.inbound) : '—') },
          { header: t('inventory.reorder.suggested'), align: 'right', cell: r => <b>{num(r.suggested_quantity)}</b> },
          { header: t('inventory.reorder.status'), cell: r => <StockPill quantity={r.quantity} threshold={r.low_stock_threshold} /> },
          { header: '', align: 'right', cell: r => r.operation_id
            ? <button className="btn sm gold" disabled={r.suggested_quantity === 0} onClick={() => onRequestTransfer(r)}>{t('inventory.reorder.requestTransfer')}</button>
            : <button className="btn sm" onClick={() => onRecordReceipt(r)}>{t('inventory.reorder.recordReceipt')}</button> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
