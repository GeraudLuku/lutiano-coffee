import { useTranslation } from 'react-i18next';
import { DataTable, ErrorNote, Pager, Panel, Pill, TitleCell, ListState } from '../../../components/ui';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { inventoryApi } from '../../../api/services';
import { dateTime, num } from '../../../utils/format';
import { inventoryLabels } from '../../../i18n/labels';

export function ReceiptsTab({ version }: { version: number }) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => inventoryApi.receipts({ page, size }), [version]);
  return (
    <Panel>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('inventory.history.emptyReceipts') }}>
        <DataTable rows={items} rowKey={r => r.id} columns={[
          { header: t('inventory.history.date'), cell: r => dateTime(r.created_at) },
          { header: t('inventory.history.product'), cell: r => <TitleCell title={r.product_name} sub={r.sku} /> },
          { header: t('inventory.history.type'), cell: r => <Pill tone={r.source === 'SUPPLIER' ? 'green' : 'grey'}>{L.receiptSource(r.source) ?? r.source}</Pill> },
          { header: t('inventory.history.supplierRef'), cell: r => <TitleCell title={r.supplier ?? '—'} sub={r.reference ?? undefined} /> },
          { header: t('inventory.history.quantity'), align: 'right', cell: r => `+${num(r.quantity)}` },
          { header: t('inventory.history.recordedBy'), cell: r => <TitleCell title={r.actor_name ?? '—'} sub={r.note ?? undefined} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}

export function DiscrepanciesTab({ version }: { version: number }) {
  const { t } = useTranslation();
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => inventoryApi.discrepancies({ page, size }), [version]);
  return (
    <Panel>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('inventory.history.emptyDiscrepancies'), text: t('inventory.history.emptyDiscrepanciesText') }}>
        <DataTable rows={items} rowKey={d => d.id} columns={[
          { header: t('inventory.history.date'), cell: d => dateTime(d.created_at) },
          { header: t('inventory.history.product'), cell: d => <b>{d.product_name}</b> },
          { header: t('inventory.history.location'), cell: d => d.operation_name },
          { header: t('inventory.history.sent'), align: 'right', cell: d => num(d.sent_quantity) },
          { header: t('inventory.history.received'), align: 'right', cell: d => num(d.received_quantity) },
          { header: t('inventory.history.difference'), align: 'right', className: 'warn', cell: d => num(d.received_quantity - d.sent_quantity) },
          { header: t('inventory.history.reason'), cell: d => <TitleCell title={d.note ?? '—'} sub={d.confirmed_by_name ?? undefined} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
