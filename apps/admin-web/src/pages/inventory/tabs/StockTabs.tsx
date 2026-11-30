import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable, Empty, FilterBar, Pager, Panel, SearchInput, SelectFilter, TitleCell } from '../../../components/ui';
import { CentralStockTable, StockPill } from '../../../components/domain';
import { usePaged } from '../../../hooks/usePaged';
import { num } from '../../../utils/format';
import { matches } from '../../../utils/text';
import type { CentralStock, LocationStock, Operation } from '../../../types/models';

export function CentralTab({ rows }: { rows: CentralStock[] }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const filtered = rows.filter(r => matches(q, r.name, r.sku));
  const { items, pager } = usePaged(filtered);
  return (
    <Panel>
      <FilterBar><SearchInput value={q} onChange={setQ} placeholder={t('inventory.stock.searchProduct')} /></FilterBar>
      {filtered.length === 0 ? <Empty title={t('inventory.stock.emptyProducts')} /> : <CentralStockTable rows={items} />}
      <Pager {...pager} />
    </Panel>
  );
}

export function LocationStockTab({ rows, operations }: { rows: LocationStock[]; operations: Operation[] }) {
  const { t } = useTranslation();
  const [op, setOp] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const filtered = rows.filter(r => (!op || r.operation_id === op) && (!lowOnly || r.quantity <= r.low_stock_threshold));
  const { items, pager } = usePaged(filtered);
  return (
    <Panel>
      <FilterBar>
        <SelectFilter label={t('inventory.stock.salesLocation')} value={op} onChange={setOp} allLabel={t('inventory.stock.allLocations')} options={operations.map(o => [o.id, o.name])} />
        <label className="check"><input type="checkbox" checked={lowOnly} onChange={e => setLowOnly(e.target.checked)} />{t('inventory.stock.lowOnly')}</label>
      </FilterBar>
      {filtered.length === 0 ? <Empty title={t('inventory.stock.emptyTitle')} text={t('inventory.stock.emptyText')} /> : (
        <DataTable rows={items} rowKey={r => r.operation_id + r.product_id} columns={[
          { header: t('inventory.stock.location'), cell: r => <TitleCell title={<Link className="link" to={`/locations/${r.operation_id}`}>{r.operation_name}</Link>} sub={r.operation_code} /> },
          { header: t('inventory.stock.product'), cell: r => <TitleCell title={r.name} sub={r.sku} /> },
          { header: t('inventory.stock.available'), align: 'right', cell: r => num(r.quantity) },
          { header: t('inventory.stock.status'), cell: r => <StockPill quantity={r.quantity} threshold={r.low_stock_threshold} /> },
        ]} />
      )}
      <Pager {...pager} />
    </Panel>
  );
}
