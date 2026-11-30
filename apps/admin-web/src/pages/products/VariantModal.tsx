import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { productsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Field, FormGrid, FormModal, Switch } from '../../components/ui';
import type { Product, ProductDetail } from '../../types/models';

/** Add or edit one variant (design: Variant Management). */
export function VariantModal({ parent, variant, onClose, onDone }: { parent: ProductDetail; variant?: Product; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(variant?.variant_name ?? '');
  const [sku, setSku] = useState(variant?.sku ?? `${parent.sku}-`);
  const [unit, setUnit] = useState(variant?.unit ?? parent.unit ?? '');
  const [price, setPrice] = useState(variant ? String(variant.price_xaf) : '');
  const [threshold, setThreshold] = useState(String(variant?.low_stock_threshold ?? parent.low_stock_threshold));
  const [trackStock, setTrackStock] = useState(variant?.track_stock ?? parent.track_stock);
  const [active, setActive] = useState(variant?.active ?? true);
  const { busy, error, setError, run } = useAction();

  async function submit() {
    const p = Number(price);
    if (!Number.isInteger(p) || p < 0 || price === '') { setError(t('products.variant.priceError')); return; }
    const body = { variantName: name, sku, unit, priceXaf: p, lowStockThreshold: Number(threshold), trackStock, active };
    const ok = await run(() => (variant ? productsApi.updateVariant(parent.id, variant.id, body) : productsApi.addVariant(parent.id, body)),
      variant ? t('products.variant.updated') : t('products.variant.added'));
    if (ok) onDone();
  }

  return (
    <FormModal title={variant ? t('products.variant.editTitle', { name: variant.variant_name }) : t('products.variant.addTitle', { name: parent.name })}
      submitLabel={variant ? t('products.variant.save') : t('products.variant.add')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <FormGrid>
        <Field label={t('products.variant.name')} required hint={t('products.variant.nameHint')}>
          <input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={80} />
        </Field>
        <Field label={t('products.variant.sku')} required><input className="input" value={sku} onChange={e => setSku(e.target.value.toUpperCase())} required maxLength={80} /></Field>
        <Field label={t('products.variant.price')} required hint={variant ? t('products.variant.priceChanges') : undefined}>
          <input className="input" type="number" min={0} step={1} value={price} onChange={e => setPrice(e.target.value)} required />
        </Field>
        <Field label={t('products.variant.unit')}><input className="input" value={unit} onChange={e => setUnit(e.target.value)} maxLength={30} /></Field>
        <Field label={t('products.variant.lowStock')} required><input className="input" type="number" min={0} step={1} value={threshold} onChange={e => setThreshold(e.target.value)} required /></Field>
        <Field label={t('products.variant.trackStock')} group>
          <Switch checked={trackStock} onChange={setTrackStock} label={trackStock ? t('products.variant.tracked') : t('products.variant.notTracked')} />
        </Field>
      </FormGrid>
      <Field label={t('products.variant.status')} group>
        <Switch checked={active} onChange={setActive} label={active ? t('products.variant.active') : t('products.variant.inactive')} />
      </Field>
    </FormModal>
  );
}
