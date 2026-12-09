import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Plus, PlusSquare } from 'lucide-react';
import { addonGroupsApi, addonsApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, Empty, ErrorNote, Field, FormGrid, FormModal, ImageField, Note, PageHeader, Pager, Panel, Switch, TitleCell, ListState } from '../../components/ui';
import { ProductThumb, StatusPill } from '../../components/domain';
import { uploadPicked } from '../../utils/images';
import { xaf } from '../../utils/format';
import { ADDON_NAME_MAX, ruleSummary } from './addonRules';
import type { Addon, AddonGroup } from '../../types/models';

/** Add-on groups: each sets how a customer chooses its add-ons. Products offer whole groups (set on the product's Add-ons tab). */
export function AddonsPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const admin = can('ADMIN');
  const groups = usePagedQuery((page, size) => addonGroupsApi.list({ page, size }), []);
  const allGroups = useLoad(() => addonGroupsApi.all(), []);
  const [editingGroup, setEditingGroup] = useState<AddonGroup | 'new' | null>(null);
  const [editingAddon, setEditingAddon] = useState<{ addon?: Addon; groupId?: string } | null>(null);
  const reloadAll = () => { groups.reload(); allGroups.reload(); };
  return (
    <>
      <PageHeader title={t('products.addons.title')} subtitle={t('products.addons.subtitle')} crumbs={[[t('products.list.crumbProducts'), '/products'], [t('products.addons.title')]]}
        actions={admin && <button className="btn gold" onClick={() => setEditingGroup('new')}><Plus size={18} />{t('products.addonGroups.new')}</button>} />
      <ErrorNote error={groups.error || allGroups.error} retry={reloadAll} />
      <Note>{t('products.addons.note')}</Note>
      <ListState loading={groups.loading} data={groups.data} items={groups.items} empty={{ title: t('products.addonGroups.emptyTitle'), text: t('products.addonGroups.emptyText') }}>
        {groups.items.map(g => (
          <GroupPanel key={g.id} group={g} admin={admin}
            onEditGroup={() => setEditingGroup(g)}
            onAddAddon={() => setEditingAddon({ groupId: g.id })}
            onEditAddon={addon => setEditingAddon({ addon })} />
        ))}
      </ListState>
      <Pager {...groups.pager} />
      {editingGroup && <GroupModal group={editingGroup === 'new' ? undefined : editingGroup} onClose={() => setEditingGroup(null)} onDone={() => { setEditingGroup(null); reloadAll(); }} />}
      {editingAddon && <AddonModal addon={editingAddon.addon} defaultGroupId={editingAddon.groupId} groups={allGroups.data ?? []}
        onClose={() => setEditingAddon(null)} onDone={() => { setEditingAddon(null); reloadAll(); }} />}
    </>
  );
}

function GroupPanel({ group, admin, onEditGroup, onAddAddon, onEditAddon }: {
  group: AddonGroup; admin: boolean; onEditGroup: () => void; onAddAddon: () => void; onEditAddon: (a: Addon) => void;
}) {
  const { t } = useTranslation();
  const defaultAddon = group.addons.find(a => a.id === group.default_addon_id);
  return (
    <Panel title={group.name} icon={<PlusSquare size={19} />}
      action={admin && <>
        <button className="btn sm" onClick={onEditGroup}><Pencil size={14} />{t('products.addonGroups.edit')}</button>{' '}
        <button className="btn gold sm" onClick={onAddAddon}><Plus size={14} />{t('products.addonGroups.addAddon')}</button>
      </>}>
      <p className="muted small">
        <b>{ruleSummary(group, t)}</b>
        {!group.active && <em className="muted"> · {t('products.addonGroups.inactive')}</em>}
        {' · '}{defaultAddon ? t('products.addonGroups.defaultIs', { name: defaultAddon.name }) : t('products.addonGroups.noDefault')}
      </p>
      {group.description && <p className="muted small">{group.description}</p>}
      {group.addons.length === 0 ? <Empty title={t('products.addonGroups.noAddonsTitle')} text={t('products.addonGroups.noAddonsText')} /> : (
        <DataTable rows={group.addons} rowKey={a => a.id} columns={[
          { header: t('products.list.product'), cell: a => <TitleCell lead={<ProductThumb url={a.image_url} />} title={a.name} /> },
          { header: t('products.addons.price'), align: 'right', cell: a => `+${xaf(a.price_xaf)}` },
          { header: t('products.addons.status'), cell: a => <StatusPill active={a.active} /> },
          ...(admin ? [{ header: '', align: 'right' as const, cell: (a: Addon) => <button className="btn sm" onClick={() => onEditAddon(a)}><Pencil size={14} />{t('products.addons.edit')}</button> }] : []),
        ]} />
      )}
      <p className="muted small">
        {group.products.length > 0 ? t('products.addonGroups.offeredOn', { products: group.products.map(p => p.name).join(', ') }) : t('products.addonGroups.notOffered')}
      </p>
    </Panel>
  );
}

/** Creates or edits a group: its rule (required, one or several, the most and fewest choices) and its default. */
function GroupModal({ group, onClose, onDone }: { group?: AddonGroup; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [required, setRequired] = useState(group ? group.min_select >= 1 : false);
  const [several, setSeveral] = useState(group ? group.max_select !== 1 : false);
  const [minValue, setMinValue] = useState(String(group && group.min_select >= 1 ? group.min_select : 1));
  const [maxValue, setMaxValue] = useState(group?.max_select == null || group.max_select === 1 ? '' : String(group.max_select));
  const [defaultId, setDefaultId] = useState(group?.default_addon_id ?? '');
  const [sortOrder, setSortOrder] = useState(String(group?.sort_order ?? 0));
  const [active, setActive] = useState(group?.active ?? true);
  const freeAddons = (group?.addons ?? []).filter(a => a.active && a.price_xaf === 0);
  const { busy, error, run } = useAction();

  async function submit() {
    const body = {
      name,
      description,
      minSelect: required ? (several ? Math.max(1, Number(minValue) || 1) : 1) : 0,
      maxSelect: several ? (maxValue.trim() === '' ? null : Number(maxValue)) : 1,
      defaultAddonId: defaultId || null,
      sortOrder: Number(sortOrder) || 0,
      active,
    };
    const saved = await run(() => (group ? addonGroupsApi.update(group.id, body) : addonGroupsApi.create(body)),
      group ? t('products.addonGroups.updated') : t('products.addonGroups.created'));
    if (saved) onDone();
  }

  return (
    <FormModal title={group ? t('products.addonGroups.editTitle') : t('products.addonGroups.addTitle')}
      submitLabel={group ? t('products.addonGroups.saveChanges') : t('products.addonGroups.addSubmit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('products.addonGroups.nameLabel')} required>
        <input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={80} placeholder={t('products.addonGroups.namePlaceholder')} />
      </Field>
      <Field label={t('products.addonGroups.descriptionLabel')}>
        <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} maxLength={255} />
      </Field>
      <Field label={t('products.addonGroups.requiredLabel')} group hint={t('products.addonGroups.requiredHint')}>
        <Switch checked={required} onChange={setRequired} label={required ? t('products.addonGroups.required') : t('products.addonGroups.optional')} />
      </Field>
      <Field label={t('products.addonGroups.choiceLabel')} group>
        <div className="segmented">
          <button type="button" className={`btn sm${!several ? ' gold' : ''}`} onClick={() => setSeveral(false)}>{t('products.addonGroups.choiceOne')}</button>
          <button type="button" className={`btn sm${several ? ' gold' : ''}`} onClick={() => setSeveral(true)}>{t('products.addonGroups.choiceSeveral')}</button>
        </div>
      </Field>
      {several && (
        <FormGrid>
          {required && (
            <Field label={t('products.addonGroups.atLeastLabel')} required>
              <input className="input" type="number" min={1} step={1} value={minValue} onChange={e => setMinValue(e.target.value)} required />
            </Field>
          )}
          <Field label={t('products.addonGroups.atMostLabel')} hint={t('products.addonGroups.atMostHint')}>
            <input className="input" type="number" min={1} step={1} value={maxValue} onChange={e => setMaxValue(e.target.value)} />
          </Field>
        </FormGrid>
      )}
      <Field label={t('products.addonGroups.preview')} group>
        <p className="muted small"><b>{ruleSummary({ min_select: required ? (several ? Math.max(1, Number(minValue) || 1) : 1) : 0, max_select: several ? (maxValue.trim() === '' ? null : Number(maxValue)) : 1 }, t)}</b></p>
      </Field>
      {group ? (
        <Field label={t('products.addonGroups.defaultLabel')} hint={freeAddons.length ? t('products.addonGroups.defaultHint') : t('products.addonGroups.defaultNeedsFree')}>
          <select className="input" value={defaultId} onChange={e => setDefaultId(e.target.value)}>
            <option value="">{t('products.addonGroups.noDefault')}</option>
            {freeAddons.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      ) : <p className="muted small">{t('products.addonGroups.defaultAfterCreate')}</p>}
      <FormGrid>
        <Field label={t('products.addonGroups.sortOrder')}><input className="input" type="number" step={1} value={sortOrder} onChange={e => setSortOrder(e.target.value)} /></Field>
      </FormGrid>
      <Field label={t('products.addons.status')} group>
        <Switch checked={active} onChange={setActive} label={active ? t('products.addons.active') : t('products.addons.inactive')} />
      </Field>
    </FormModal>
  );
}

/** Creates or edits an add-on and chooses its group. Moving it to another group can also offer that group on the products that had the old one. */
function AddonModal({ addon, defaultGroupId, groups, onClose, onDone }: {
  addon?: Addon; defaultGroupId?: string; groups: AddonGroup[]; onClose: () => void; onDone: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(addon?.name ?? '');
  const [description, setDescription] = useState(addon?.description ?? '');
  const [price, setPrice] = useState(addon ? String(addon.price_xaf) : '');
  const [sortOrder, setSortOrder] = useState(String(addon?.sort_order ?? 0));
  const [active, setActive] = useState(addon?.active ?? true);
  const [groupId, setGroupId] = useState(addon?.group_id ?? defaultGroupId ?? groups[0]?.id ?? '');
  const [linkGroup, setLinkGroup] = useState(true);
  const [image, setImage] = useState<File | null>(null);
  const { busy, error, setError, run } = useAction();
  const chosen = groups.find(g => g.id === groupId);
  const moved = !!addon && groupId !== addon.group_id;
  const oldProducts = addon?.products ?? [];

  async function submit() {
    const p = Number(price);
    if (!Number.isInteger(p) || p < 0 || price === '') { setError(t('products.addons.priceError')); return; }
    const body = { name, priceXaf: p, sortOrder: Number(sortOrder) || 0, active, description, groupId, linkGroupToCurrentProducts: moved ? linkGroup : undefined };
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
        <input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={ADDON_NAME_MAX} placeholder={t('products.addons.namePlaceholder')} />
      </Field>
      <Field label={t('products.addonGroups.groupLabel')} required>
        <select className="input" value={groupId} onChange={e => setGroupId(e.target.value)} required>
          {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </Field>
      {!moved && chosen && (
        <p className="muted small">{chosen.products.length > 0
          ? t('products.addonGroups.joinsOffered', { group: chosen.name, products: chosen.products.map(p => p.name).join(', ') })
          : t('products.addonGroups.joinsNobody', { group: chosen.name })}</p>
      )}
      {moved && (
        <Field label={t('products.addonGroups.moveLabel')} group>
          {oldProducts.length > 0 ? (
            <>
              <label className="check">
                <input type="checkbox" checked={linkGroup} onChange={e => setLinkGroup(e.target.checked)} />
                <span>{t('products.addonGroups.linkOnMove', { group: chosen?.name ?? '', products: oldProducts.map(p => p.name).join(', ') })}</span>
              </label>
              {!linkGroup && <p className="muted small">{t('products.addonGroups.moveWarning', { group: addon?.group_name ?? '', target: chosen?.name ?? '' })}</p>}
            </>
          ) : <p className="muted small">{t('products.addonGroups.moveNobody', { group: addon?.group_name ?? '' })}</p>}
        </Field>
      )}
      <Field label={t('products.addons.descriptionLabel')} hint={t('products.addons.descriptionHint')}>
        <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)} maxLength={255} />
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
