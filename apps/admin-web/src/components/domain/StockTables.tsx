import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DataTable, LevelBar, TitleCell } from '../ui';
import { ProductThumb } from './ProductThumb';
import { StockPill } from './Pills';
import { num } from '../../utils/format';
import { stockScale, stockStatus } from '../../utils/stock';
import type { CentralStock, LocationStock } from '../../types/models';

/** Product stock at one location (location detail page). */
export function ProductStockTable({ rows, empty }: { rows: LocationStock[]; empty?: string }) {
  const { t } = useTranslation();
  if (!rows.length) return <p className="muted pad">{empty ?? t('ui.stock.noneHere')}</p>;
  return (
    <DataTable rows={rows} rowKey={r => r.product_id} columns={[
      { header: t('products.list.colProduct'), cell: r => <TitleCell lead={<ProductThumb url={r.image_url} size={36} />} title={r.name} sub={r.sku} /> },
      { header: t('inventory.stock.available'), align: 'right', cell: r => num(r.quantity) },
      { header: t('inventory.stock.status'), cell: r => <StockPill quantity={r.quantity} threshold={r.low_stock_threshold} /> },
    ]} />
  );
}

/** Central warehouse stock with level bars (inventory page). */
export function CentralStockTable({ rows }: { rows: CentralStock[] }) {
  const { t } = useTranslation();
  return (
    <DataTable rows={rows} rowKey={r => r.product_id} columns={[
      { header: t('products.list.colProduct'), cell: r => <TitleCell lead={<ProductThumb url={r.image_url} size={38} />} title={<Link className="link" to={`/products/${r.product_id}`}>{r.name}</Link>} sub={`${r.sku}${r.active ? '' : ` · ${t('products.list.inactive')}`}`} /> },
      { header: t('products.list.colCategory'), cell: r => r.category },
      { header: t('inventory.stock.quantity'), align: 'right', cell: r => num(r.quantity) },
      { header: t('inventory.stock.level'), className: 'level-cell', cell: r => <LevelBar value={r.quantity} max={stockScale(r.quantity, r.low_stock_threshold)} tone={stockStatus(r.quantity, r.low_stock_threshold, t)[0]} /> },
      { header: t('inventory.stock.status'), cell: r => <StockPill quantity={r.quantity} threshold={r.low_stock_threshold} /> },
    ]} />
  );
}
