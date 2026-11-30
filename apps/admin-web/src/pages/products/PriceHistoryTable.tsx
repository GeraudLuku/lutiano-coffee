import { useTranslation } from 'react-i18next';
import { productsApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, Empty, ErrorNote, Pager } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import type { PriceChange } from '../../types/models';
import { Delta } from '../inventory/InventoryBadges';

/** Dated price changes for a product (and, for a parent, all its variants), a page at a time. */
export function PriceHistoryTable({ productId, showVariant }: { productId: string; showVariant: boolean }) {
  const { t } = useTranslation();
  const { items, pager, error, loading, reload } = usePagedQuery((page, size) => productsApi.priceHistory(productId, { page, size }), [productId]);
  if (!loading && !items.length && !error) return <Empty title={t('products.price.noChanges')} />;
  return (
    <>
    <ErrorNote error={error} retry={reload} />
    <DataTable rows={items} rowKey={h => h.id} columns={[
      { header: t('products.price.effectiveFrom'), cell: h => dateTime(h.changed_at) },
      ...(showVariant ? [{ header: t('products.price.variant'), cell: (h: PriceChange) => h.variant_name ?? h.product_name }] : []),
      { header: t('products.price.previous'), align: 'right', cell: h => (h.previous_price_xaf == null ? t('products.price.initialPrice') : xaf(h.previous_price_xaf)) },
      { header: t('products.price.newPrice'), align: 'right', cell: h => <b>{xaf(h.price_xaf)}</b> },
      { header: t('products.price.change'), align: 'right', cell: h => (h.previous_price_xaf == null ? '—' : <Delta value={h.price_xaf - h.previous_price_xaf} />) },
      { header: t('products.price.by'), cell: h => h.changed_by_name ?? t('products.price.system') },
    ]} />
    <Pager {...pager} />
    </>
  );
}
