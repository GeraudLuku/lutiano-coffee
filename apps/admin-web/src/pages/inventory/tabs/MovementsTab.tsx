import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { inventoryApi } from '../../../api/services';
import { DataTable, ErrorNote, FilterBar, Pager, Panel, SelectFilter, TitleCell, ListState } from '../../../components/ui';
import { usePagedQuery } from '../../../hooks/usePagedQuery';
import { useAction } from '../../../hooks/useAction';
import { fetchAll } from '../../../api/pages';
import { dateTime, doualaDate } from '../../../utils/format';
import { saveFile, toCsv } from '../../../utils/files';
import { CENTRAL } from '../../../utils/inventoryLabels';
import { inventoryLabels } from '../../../i18n/labels';
import type { Operation, Product } from '../../../types/models';
import { Delta, MovementTypePill } from '../InventoryBadges';

/** The stock ledger: every change to every balance, newest first. */
export function MovementsTab({ operations, products, version }: { operations: Operation[]; products: Product[]; version: number }) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const [location, setLocation] = useState('');
  const [productId, setProductId] = useState('');
  const [type, setType] = useState('');
  const [from, setFrom] = useState(doualaDate(-29));
  const [to, setTo] = useState(doualaDate());
  const filters = { location: location || undefined, productId: productId || undefined, type: type || undefined, from, to };
  const { data, items, error, loading, reload, pager } = usePagedQuery((page, size) => inventoryApi.ledger({ ...filters, page, size }),
    [location, productId, type, from, to, version]);
  const exporting = useAction();

  const exportCsv = () => exporting.run(async () => saveFile(toCsv(
    (await fetchAll((page, size) => inventoryApi.ledger({ ...filters, page, size }))).map(m => ({ ...m, created_at: dateTime(m.created_at), movement_type: L.movementType[m.movement_type]?.[0] ?? m.movement_type })),
    [['created_at', t('inventory.movements.csvDate')], ['location_name', t('inventory.movements.csvLocation')], ['product_name', t('inventory.movements.csvProduct')],
      ['movement_type', t('inventory.movements.csvType')], ['quantity_delta', t('inventory.movements.csvChange')], ['balance_after', t('inventory.movements.csvBalance')],
      ['reference_label', t('inventory.movements.csvReference')], ['actor_name', t('inventory.movements.csvBy')], ['note', t('inventory.movements.csvNote')]]),
  `lutiano-stock-movements-${from}-to-${to}.csv`));

  return (
    <Panel>
      <FilterBar labelled>
        <label><span>{t('inventory.movements.from')}</span><input className="input" type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
        <label><span>{t('inventory.movements.to')}</span><input className="input" type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
        <label><span>{t('inventory.movements.location')}</span>
          <SelectFilter label={t('inventory.movements.location')} value={location} onChange={setLocation} allLabel={t('inventory.movements.allLocations')}
            options={[[CENTRAL, t('inventory.adjustments.centralStock')], ...operations.map(o => [o.id, o.name] as [string, string])]} />
        </label>
        <label><span>{t('inventory.movements.product')}</span>
          <SelectFilter label={t('inventory.movements.product')} value={productId} onChange={setProductId} allLabel={t('inventory.movements.allProducts')} options={products.map(p => [p.id, p.name])} />
        </label>
        <label><span>{t('inventory.movements.type')}</span>
          <SelectFilter label={t('inventory.movements.type')} value={type} onChange={setType} allLabel={t('inventory.movements.allTypes')}
            options={Object.entries(L.movementType).map(([k, [l]]) => [k, l])} />
        </label>
        <button className="btn" onClick={exportCsv} disabled={!data?.total || exporting.busy}><Download size={16} />{exporting.busy ? t('inventory.movements.exporting') : t('inventory.movements.export')}</button>
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('inventory.movements.emptyTitle') }}>
        <DataTable rows={items} rowKey={m => m.id} columns={[
          { header: t('inventory.movements.dateTime'), cell: m => dateTime(m.created_at) },
          { header: t('inventory.movements.location'), cell: m => m.location_name },
          { header: t('inventory.movements.product'), cell: m => <TitleCell title={m.product_name} sub={m.sku} /> },
          { header: t('inventory.movements.type'), cell: m => <MovementTypePill type={m.movement_type} /> },
          { header: t('inventory.adjustments.change'), align: 'right', cell: m => <Delta value={m.quantity_delta} /> },
          { header: t('inventory.movements.balanceAfter'), align: 'right', cell: m => m.balance_after ?? '—' },
          { header: t('inventory.movements.reference'), cell: m => <TitleCell title={m.reference_label ?? '—'} sub={m.note ?? undefined} /> },
          { header: t('inventory.movements.by'), cell: m => m.actor_name ?? t('inventory.movements.system') },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
