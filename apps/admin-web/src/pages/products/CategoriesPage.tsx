import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, Tags } from 'lucide-react';
import { categoriesApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Field, FormGrid, FormModal, ImageField, PageHeader, Pager, Panel, Switch, TitleCell, ListState } from '../../components/ui';
import { ProductThumb, StatusPill } from '../../components/domain';
import { uploadPicked } from '../../utils/images';
import { num } from '../../utils/format';
import type { Category } from '../../types/models';

/** Managed product categories. Renaming updates every product in the category; inactive categories are hidden from product forms. */
export function CategoriesPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const { items, pager, data, error, loading, reload } = usePagedQuery((page, size) => categoriesApi.list({ page, size }), []);
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const admin = can('ADMIN');
  return (
    <>
      <PageHeader title={t('products.categories.title')} subtitle={t('products.categories.subtitle')} crumbs={[[t('products.list.crumbProducts'), '/products'], [t('products.categories.title')]]}
        actions={admin && <button className="btn gold" onClick={() => setEditing('new')}><Plus size={18} />{t('products.categories.add')}</button>} />
      <ErrorNote error={error} retry={reload} />
      <Panel title={t('products.categories.count', { count: data?.total ?? 0 })} icon={<Tags size={19} />}>
        <ListState loading={loading} data={data} items={items} empty={{ title: t('products.categories.emptyTitle') }}>
          <DataTable rows={items} rowKey={c => c.id} columns={[
            { header: t('products.categories.name'), cell: c => <TitleCell lead={<ProductThumb url={c.image_url} />} title={c.name} sub={c.description ?? undefined} /> },
            { header: t('products.categories.products'), align: 'right', cell: c => num(c.product_count) },
            { header: t('products.categories.sortOrder'), align: 'right', cell: c => c.sort_order },
            { header: t('products.categories.status'), cell: c => <StatusPill active={c.active} /> },
            ...(admin ? [{ header: '', align: 'right' as const, cell: (c: Category) => <button className="btn sm" onClick={() => setEditing(c)}><Pencil size={14} />{t('products.categories.edit')}</button> }] : []),
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {editing && <CategoryModal category={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />}
    </>
  );
}

function CategoryModal({ category, onClose, onDone }: { category?: Category; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [sortOrder, setSortOrder] = useState(String(category?.sort_order ?? 0));
  const [active, setActive] = useState(category?.active ?? true);
  const [image, setImage] = useState<File | null>(null);
  const { busy, error, run } = useAction();
  async function submit() {
    const body = { name, description, sortOrder: Number(sortOrder) || 0, active };
    const saved = await run(async () => {
      const c = category ? await categoriesApi.update(category.id, body) : await categoriesApi.create(body);
      await uploadPicked(image, file => categoriesApi.uploadImage(c.id, file), t('ui.what.category'));
      return c;
    }, category ? t('products.categories.updated') : t('products.categories.created'));
    if (saved) onDone();
  }
  const renamed = category && name.trim() && name.trim() !== category.name;
  return (
    <FormModal title={category ? t('products.categories.editTitle') : t('products.categories.addTitle')}
      submitLabel={category ? t('products.categories.saveChanges') : t('products.categories.addSubmit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('products.categories.image')} group hint={t('products.categories.imageHint')}><ImageField url={category?.image_url} file={image} onChange={setImage} compact /></Field>
      <Field label={t('products.categories.nameLabel')} required hint={renamed ? t('products.categories.renamedHint', { count: category!.product_count }) : undefined}>
        <input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={60} />
      </Field>
      <Field label={t('products.categories.description')}><input className="input" value={description} onChange={e => setDescription(e.target.value)} maxLength={255} /></Field>
      <FormGrid>
        <Field label={t('products.categories.sortOrder')} hint={t('products.categories.sortOrderHint')}>
          <input className="input" type="number" step={1} value={sortOrder} onChange={e => setSortOrder(e.target.value)} />
        </Field>
        <Field label={t('products.categories.status')} group hint={!active ? t('products.categories.hiddenHint') : undefined}>
          <Switch checked={active} onChange={setActive} label={active ? t('products.categories.activeWord') : t('products.categories.inactiveWord')} />
        </Field>
      </FormGrid>
    </FormModal>
  );
}
