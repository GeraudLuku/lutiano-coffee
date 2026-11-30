import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ImagePlus, Info, Layers, Plus, Settings2, Trash2, Wallet } from 'lucide-react';
import { mediaUrl } from '../../api/client';
import { categoriesApi, productsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { ErrorNote, Field, FormGrid, Loading, Note, PageHeader, Panel, Switch, toast } from '../../components/ui';
import { errorMessage } from '../../utils/errors';
import { CategoryField } from './CategoryField';
import { safeImageSrc } from '../../utils/images';

interface FormState {
  name: string; category: string; sku: string; description: string; unit: string; priceXaf: string; lowStockThreshold: string;
  active: boolean; trackStock: boolean; loyaltyEligible: boolean; promotionEligible: boolean; requireVariants: boolean;
}
const EMPTY: FormState = {
  name: '', category: '', sku: '', description: '', unit: '', priceXaf: '', lowStockThreshold: '10',
  active: true, trackStock: true, loyaltyEligible: true, promotionEligible: true, requireVariants: false,
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** A variant typed into the form before the product exists; saved right after the product. */
interface VariantDraft { name: string; sku: string; unit: string; price: string; threshold: string }

/** Add / Edit Product (design: Product Catalog board, panel 2). Variants are managed on the product page. */
export function ProductFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const editing = !!id;
  const existing = useLoad(() => (id ? productsApi.get(id) : Promise.resolve(null)), [id]);
  const categories = useLoad(() => categoriesApi.list(), []);
  const [f, setF] = useState<FormState>(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [drafts, setDrafts] = useState<VariantDraft[]>([]);
  const setDraft = (i: number, patch: Partial<VariantDraft>) => setDrafts(prev => prev.map((d, n) => (n === i ? { ...d, ...patch } : d)));
  const filePreview = useObjectUrl(file);
  const { busy, error, setError, run } = useAction();

  useEffect(() => {
    const d = existing.data;
    if (!d) return;
    if (d.kind === 'VARIANT') { nav(`/products/${d.parent_id}?tab=variants`, { replace: true }); return; }
    setF({
      name: d.name, category: d.category, sku: d.sku, description: d.description ?? '', unit: d.unit ?? '',
      priceXaf: String(d.price_xaf), lowStockThreshold: String(d.low_stock_threshold), active: d.active, trackStock: d.track_stock,
      loyaltyEligible: d.loyalty_eligible, promotionEligible: d.promotion_eligible, requireVariants: d.kind === 'PARENT',
    });
  }, [existing.data, nav]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF(prev => ({ ...prev, [k]: v }));
  const setCategory = useCallback((v: string) => setF(prev => ({ ...prev, category: v })), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const price = Number(f.priceXaf), threshold = Number(f.lowStockThreshold);
    if (!f.requireVariants && (!Number.isInteger(price) || price < 0 || f.priceXaf === '')) { setError(t('products.form.priceError')); return; }
    for (const d of drafts) {
      const price = Number(d.price);
      if (!d.name.trim() || !d.sku.trim() || d.price === '' || !Number.isInteger(price) || price < 0) { setError(t('products.form.variantError')); return; }
    }
    const saved = await run(async () => {
      const body = {
        name: f.name, category: f.category, sku: f.sku, description: f.description, unit: f.unit, lowStockThreshold: threshold,
        priceXaf: f.requireVariants ? undefined : price, active: f.active, trackStock: f.trackStock,
        loyaltyEligible: f.loyaltyEligible, promotionEligible: f.promotionEligible, requireVariants: f.requireVariants,
      };
      const product = editing ? await productsApi.update(id!, body) : await productsApi.create(body);
      if (!editing && f.requireVariants) {
        for (const d of drafts) {
          try { await productsApi.addVariant(product.id, { variantName: d.name, sku: d.sku, unit: d.unit || f.unit, priceXaf: Number(d.price), lowStockThreshold: Number(d.threshold) || threshold, trackStock: f.trackStock, active: true }); }
          catch (x) { toast(t('products.form.variantFailed', { name: d.name, error: errorMessage(x) }), 'error'); }
        }
      }
      if (file) {
        try { await productsApi.uploadImage(product.id, file); }
        catch (x) { toast(t('products.form.imageFailed', { error: errorMessage(x) }), 'error'); }
      }
      return product;
    }, editing ? t('products.form.updated') : f.requireVariants ? t('products.form.createdVariants') : t('products.form.created'));
    if (saved) nav(`/products/${saved.id}${!editing && f.requireVariants ? '?tab=variants' : ''}`);
  }

  function pickFile(picked: File | null) {
    if (picked && picked.size > MAX_IMAGE_BYTES) { toast(t('products.form.imageTooBig'), 'error'); return; }
    setFile(picked);
  }

  if (editing && existing.loading) return <Loading />;
  const preview = filePreview ?? mediaUrl(existing.data?.image_url);
  const wasParent = existing.data?.kind === 'PARENT';
  return (
    <form onSubmit={submit}>
      <PageHeader title={editing ? t('products.form.editTitle') : t('products.form.addTitle')}
        subtitle={editing ? t('products.form.editSubtitle') : t('products.form.addSubtitle')}
        crumbs={[[t('products.list.crumbProducts'), '/products'], [editing ? t('products.form.editTitle') : t('products.list.addProduct')]]}
        actions={<><button type="button" className="btn" onClick={() => nav(-1)}>{t('products.form.cancel')}</button><button className="btn gold" disabled={busy}>{busy ? t('products.form.saving') : t('products.form.save')}</button></>} />
      <ErrorNote error={error || existing.error} />
      <div className="grid-form wide-left">
        <div className="stack">
          <Panel title={t('products.form.productInfo')} icon={<Info size={19} />}>
            <FormGrid>
              <Field label={t('products.form.productName')} required><input className="input" value={f.name} onChange={e => set('name', e.target.value)} required maxLength={150} /></Field>
              <CategoryField value={f.category} categories={categories.data ?? []} onChange={setCategory} onCreated={categories.reload} />
              <Field label={f.requireVariants ? t('products.form.baseSku') : t('products.form.sku')} required>
                <input className="input" value={f.sku} onChange={e => set('sku', e.target.value.toUpperCase())} required maxLength={80} />
              </Field>
              <Field label={t('products.form.unit')} hint={t('products.form.unitHint')}><input className="input" value={f.unit} onChange={e => set('unit', e.target.value)} maxLength={30} /></Field>
            </FormGrid>
            <Field label={t('products.form.description')}><textarea className="input" rows={3} value={f.description} onChange={e => set('description', e.target.value)} maxLength={500} /></Field>
          </Panel>
          <Panel title={t('products.form.productSettings')} icon={<Settings2 size={19} />}>
            <FormGrid>
              <Field label={t('products.form.requireVariant')} group hint={t('products.form.requireHint')}>
                <Switch checked={f.requireVariants} onChange={v => set('requireVariants', v)} label={f.requireVariants ? t('products.form.variantsRequired') : t('products.form.soldOne')} />
              </Field>
              <Field label={t('products.form.trackStock')} group hint={f.requireVariants ? t('products.form.trackDefault') : t('products.form.trackOff')}>
                <Switch checked={f.trackStock} onChange={v => set('trackStock', v)} label={f.trackStock ? t('products.form.tracked') : t('products.form.notTracked')} />
              </Field>
              <Field label={t('products.form.loyaltyPoints')} group hint={t('products.form.loyaltyHint')}>
                <Switch checked={f.loyaltyEligible} onChange={v => set('loyaltyEligible', v)} label={f.loyaltyEligible ? t('products.form.eligible') : t('products.form.notEligible')} />
              </Field>
              <Field label={t('products.form.promotions')} group hint={t('products.form.promoHint')}>
                <Switch checked={f.promotionEligible} onChange={v => set('promotionEligible', v)} label={f.promotionEligible ? t('products.form.eligible') : t('products.form.notEligible')} />
              </Field>
              <Field label={t('products.form.status')} group><Switch checked={f.active} onChange={v => set('active', v)} label={f.active ? t('products.form.active') : t('products.form.inactive')} /></Field>
            </FormGrid>
            {editing && f.requireVariants !== wasParent && (
              <Note tone="warn">{f.requireVariants ? t('products.form.switchHint') : t('products.form.switchBack')}</Note>
            )}
          </Panel>
          <Panel title={f.requireVariants ? t('products.form.stockDefaults') : t('products.form.pricingStock')} icon={<Wallet size={19} />}>
            <FormGrid>
              {!f.requireVariants && (
                <Field label={t('products.form.priceXaf')} required hint={t('products.form.sellersNoChange')}>
                  <input className="input" type="number" min={0} step={1} value={f.priceXaf} onChange={e => set('priceXaf', e.target.value)} required />
                </Field>
              )}
              <Field label={t('products.form.lowThreshold')} required hint={f.requireVariants ? t('products.form.trackDefault') : t('products.form.lowThresholdHint')}>
                <input className="input" type="number" min={0} step={1} value={f.lowStockThreshold} onChange={e => set('lowStockThreshold', e.target.value)} required />
              </Field>
            </FormGrid>
            {f.requireVariants && <p className="muted small">{t('products.form.eachVariant')}</p>}
          </Panel>
          {f.requireVariants && (
            <Panel title={t('products.form.productVariants')} icon={<Layers size={19} />}
              action={!editing && <button type="button" className="btn gold sm" onClick={() => setDrafts(prev => [...prev, { name: '', sku: `${f.sku}-`, unit: f.unit, price: '', threshold: f.lowStockThreshold }])}><Plus size={15} />{t('products.form.addVariant')}</button>}>
              {editing ? <p className="muted">{t('products.form.variantsEditNote')}</p>
                : drafts.length === 0 ? <p className="muted">{t('products.form.noVariantsDraft')}</p> : (
                  <div className="draft-variants">
                    <div className="draft-head"><span>{t('products.form.variantName')}</span><span>{t('products.form.skuCol')}</span><span>{t('products.form.priceCol')}</span><span>{t('products.form.lowStockCol')}</span><span /></div>
                    {drafts.map((d, i) => (
                      <div className="draft-row" key={i}>
                        <input className="input" aria-label={t('products.form.ariaVariantName')} value={d.name} onChange={e => setDraft(i, { name: e.target.value })} maxLength={80} placeholder={t('products.form.placeholderVariant')} />
                        <input className="input" aria-label={t('products.form.ariaVariantSku')} value={d.sku} onChange={e => setDraft(i, { sku: e.target.value.toUpperCase() })} maxLength={80} />
                        <input className="input" aria-label={t('products.form.ariaPrice')} type="number" min={0} step={1} value={d.price} onChange={e => setDraft(i, { price: e.target.value })} />
                        <input className="input" aria-label={t('products.form.ariaLowStock')} type="number" min={0} step={1} value={d.threshold} onChange={e => setDraft(i, { threshold: e.target.value })} />
                        <button type="button" className="btn sm" aria-label={t('products.form.removeVariant')} onClick={() => setDrafts(prev => prev.filter((_, n) => n !== i))}><Trash2 size={14} /></button>
                      </div>
                    ))}
                  </div>
                )}
              <p className="muted small">{t('products.form.loyaltyCommissionNote')}</p>
            </Panel>
          )}
        </div>
        <Panel title={t('products.form.productImage')} icon={<ImagePlus size={19} />}>
          <label className="image-drop">
            {safeImageSrc(preview) ? <img src={safeImageSrc(preview)} alt="" /> : <><ImagePlus size={36} /><span>{t('products.form.chooseImage')}</span></>}
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => pickFile(e.target.files?.[0] ?? null)} />
          </label>
          <small className="muted">{t('products.form.imageRecommend')}{f.requireVariants && t('products.form.usesImage')}</small>
        </Panel>
      </div>
    </form>
  );
}
