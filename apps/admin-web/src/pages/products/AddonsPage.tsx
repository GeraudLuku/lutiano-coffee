import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, PlusSquare } from 'lucide-react';
import { addonsApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Field, FormGrid, FormModal, ImageField, Note, PageHeader, Pager, Panel, Switch, TitleCell, ListState } from '../../components/ui';
import { ProductThumb, StatusPill } from '../../components/domain';
import { uploadPicked } from '../../utils/images';
import { xaf } from '../../utils/format';
import type { Addon } from '../../types/models';

/** Add-ons such as an extra shot or syrup. Choose which products allow each add-on on the product page. */
export function AddonsPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const { items, pager, data, error, loading, reload } = usePagedQuery((page, size) => addonsApi.list({ page, size }), []);
  const [editing, setEditing] = useState<Addon | 'new' | null>(null);
  const admin = can('ADMIN');
  return (
    <>
      <PageHeader title={t('products.addons.title')} subtitle={t('products.addons.subtitle')} crumbs={[[t('products.list.crumbProducts'), '/products'], [t('products.addons.title')]]}
        actions={admin && <button className="btn gold" onClick={() => setEditing('new')}><Plus size={18} />{t('products.addons.add')}</button>} />
      <ErrorNote error={error} retry={reload} />
      <Note>{t('products.addons.note')}</Note>
      <Panel title={t('products.addons.count', { count: data?.total ?? 0 })} icon={<PlusSquare size={19} />}>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('products.addons.emptyTitle'), text: t('products.addons.emptyText') }}>
          <DataTable rows={items} rowKey={a => a.id} columns={[
            { header: t('products.list.product'), cell: a => <TitleCell lead={<ProductThumb url={a.image_url} />} title={a.name} /> },
            { header: t('products.addons.price'), align: 'right', cell: a => `+${xaf(a.price_xaf)}` },
            { header: t('products.addons.offering'), cell: a => <OfferedBy products={a.products ?? []} /> },
            { header: t('products.addons.sortOrder'), align: 'right', cell: a => a.sort_order },
            { header: t('products.addons.status'), cell: a => <StatusPill active={a.active} /> },
            ...(admin ? [{ header: '', align: 'right' as const, cell: (a: Addon) => <button className="btn sm" onClick={() => setEditing(a)}><Pencil size={14} />{t('products.addons.edit')}</button> }] : []),
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {editing && <AddonModal addon={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
    </>
  );
}

const SHOWN_PRODUCTS = 3;

/** The products that offer an add-on, each linking to its page; the rest are summarised. */
function OfferedBy({ products }: { products: NonNullable<Addon['products']> }) {
  const { t } = useTranslation();
  if (!products.length) return <span className="muted">{t('products.addons.noneYet')}</span>;
  const rest = products.slice(SHOWN_PRODUCTS);
  return (
    <span className="offered-by">
      {products.slice(0, SHOWN_PRODUCTS).map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link className="link" to={`/products/${p.id}`}>{p.name}</Link></span>)}
      {rest.length > 0 && <span className="muted" title={rest.map(p => p.name).join(', ')}> {t('products.addons.more', { count: rest.length })}</span>}
    </span>
  );
}

function AddonModal({ addon, onClose, onDone }: { addon?: Addon; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(addon?.name ?? '');
  const [price, setPrice] = useState(addon ? String(addon.price_xaf) : '');
  const [sortOrder, setSortOrder] = useState(String(addon?.sort_order ?? 0));
  const [active, setActive] = useState(addon?.active ?? true);
  const [image, setImage] = useState<File | null>(null);
  const { busy, error, setError, run } = useAction();
  async function submit() {
    const p = Number(price);
    if (!Number.isInteger(p) || p < 0 || price === '') { setError(t('products.addons.priceError')); return; }
    const body = { name, priceXaf: p, sortOrder: Number(sortOrder) || 0, active };
    const saved = await run(async () => {
      const a = addon ? await addonsApi.update(addon.id, body) : await addonsApi.create(body);
      await uploadPicked(image, file => addonsApi.uploadImage(a.id, file), t('ui.what.addon'));
      return a;
    }, addon ? t('products.addons.updated') : t('products.addons.created'));
    if (saved) onDone();
  }
  return (
    <FormModal title={addon ? t('products.addons.editTitle') : t('products.addons.addTitle')}
      submitLabel={addon ? t('products.addons.saveChanges') : t('products.addons.addSubmit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('products.addons.image')} group hint={t('products.addons.imageHint')}><ImageField url={addon?.image_url} file={image} onChange={setImage} compact /></Field>
      <Field label={t('products.addons.nameLabel')} required>
        <input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={80} placeholder={t('products.addons.namePlaceholder')} />
      </Field>
      <FormGrid>
        <Field label={t('products.addons.priceUnit')} required hint={addon ? t('products.addons.priceChanges') : undefined}>
          <input className="input" type="number" min={0} step={1} value={price} onChange={e => setPrice(e.target.value)} required />
        </Field>
        <Field label={t('products.addons.sortOrder')}><input className="input" type="number" step={1} value={sortOrder} onChange={e => setSortOrder(e.target.value)} /></Field>
      </FormGrid>
      <Field label={t('products.addons.status')} group hint={!active ? t('products.addons.inactiveHint') : undefined}>
        <Switch checked={active} onChange={setActive} label={active ? t('products.addons.active') : t('products.addons.inactive')} />
      </Field>
    </FormModal>
  );
}
