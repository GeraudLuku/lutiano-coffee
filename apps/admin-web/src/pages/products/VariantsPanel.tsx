import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layers, Pencil, Plus } from 'lucide-react';
import { productsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { earningsLabels } from '../../i18n/shared';
import { useAction } from '../../hooks/useAction';
import { DataTable, Empty, ErrorNote, Panel, TitleCell } from '../../components/ui';
import { StatusPill, StockPill } from '../../components/domain';
import { num, xaf } from '../../utils/format';
import type { Product, ProductDetail } from '../../types/models';
import { VariantModal } from './VariantModal';

/** Variant table (design: Manage Variants). Variants are deactivated rather than deleted, so sales history stays intact. */
export function VariantsPanel({ product, canEdit, onChanged }: { product: ProductDetail; canEdit: boolean; onChanged: () => void }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const action = useAction();
  const rewards = useLoad(() => productsApi.rewards(product.id), [product.id, product.variants.length]);
  const rewardOf = (id: string) => rewards.data?.find(r => r.product_id === id);
  async function toggle(v: Product) {
    if (await action.run(() => productsApi.setActive(v.id, !v.active), v.active ? t('products.variantsPanel.deactivatedMsg') : t('products.variantsPanel.activatedMsg'))) onChanged();
  }
  return (
    <Panel title={t('products.variantsPanel.title', { count: product.variants.length })} icon={<Layers size={19} />}
      action={canEdit && <button className="btn gold sm" onClick={() => setEditing('new')}><Plus size={15} />{t('products.variantsPanel.add')}</button>}>
      <ErrorNote error={action.error} />
      {product.variants.length === 0 ? <Empty title={t('products.variantsPanel.emptyTitle')} text={t('products.variantsPanel.emptyText')} /> : (
        <DataTable rows={product.variants} rowKey={v => v.id} columns={[
          { header: t('products.variantsPanel.variantName'), cell: v => <TitleCell title={v.variant_name} sub={v.unit ?? undefined} /> },
          { header: t('products.variantsPanel.sku'), cell: v => v.sku },
          { header: t('products.variantsPanel.price'), align: 'right', cell: v => xaf(v.price_xaf) },
          { header: t('products.variantsPanel.centralStock'), align: 'right', cell: v => (v.track_stock ? num(v.central_quantity) : t('products.variantsPanel.notTracked')) },
          { header: t('products.variantsPanel.loyaltyPoints'), align: 'right', cell: v => { const r = rewardOf(v.id); return !r ? '…' : r.loyalty_eligible ? t('products.variantsPanel.points', { count: Number(r.loyalty_points) }) : '—'; } },
          { header: t('products.variantsPanel.commission'), align: 'right', cell: v => { const r = rewardOf(v.id); return r ? earningsLabels(t).commissionSummary(r.commission) : '…'; } },
          { header: t('products.variantsPanel.stockStatus'), cell: v => (v.track_stock ? <StockPill quantity={v.central_quantity} threshold={v.low_stock_threshold} /> : '—') },
          { header: t('products.variantsPanel.status'), cell: v => <StatusPill active={v.active} /> },
          ...(canEdit ? [{ header: '', align: 'right' as const, cell: (v: Product) => (
            <div className="row-actions">
              <button className="btn sm" onClick={() => setEditing(v)} aria-label={t('products.variantsPanel.editAria', { name: v.variant_name })}><Pencil size={14} />{t('products.variantsPanel.edit')}</button>
              <button className="btn sm" disabled={action.busy} onClick={() => toggle(v)}>{v.active ? t('products.variantsPanel.deactivate') : t('products.variantsPanel.activate')}</button>
            </div>
          ) }] : []),
        ]} />
      )}
      {editing && (
        <VariantModal parent={product} variant={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)} onDone={() => { setEditing(null); onChanged(); }} />
      )}
    </Panel>
  );
}
