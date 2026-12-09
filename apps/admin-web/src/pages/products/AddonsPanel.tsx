import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PlusSquare } from 'lucide-react';
import { addonGroupsApi, productsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { Empty, ErrorNote, Loading, Panel } from '../../components/ui';
import { ruleSummary } from './addonRules';
import type { ProductDetail } from '../../types/models';

/** Which add-on groups can be ordered with this product (on a parent, for all its variants). */
export function AddonsPanel({ product, canEdit, onChanged }: { product: ProductDetail; canEdit: boolean; onChanged: () => void }) {
  const { t } = useTranslation();
  const all = useLoad(() => addonGroupsApi.all(), []);
  const [selected, setSelected] = useState<string[]>(product.addon_group_ids);
  useEffect(() => setSelected(product.addon_group_ids), [product.addon_group_ids]);
  const action = useAction();
  const dirty = [...selected].sort().join() !== [...product.addon_group_ids].sort().join();
  const toggle = (id: string) => setSelected(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));

  async function save() {
    if (await action.run(() => productsApi.setAddonGroups(product.id, selected), t('products.addonsPanel.saved'))) onChanged();
  }

  // an empty group (e.g. one left behind when its last add-on moved) is offered only while it is still ticked
  const options = (all.data ?? []).filter(g => (g.active && g.addons.length > 0) || selected.includes(g.id));
  return (
    <Panel title={t('products.addonsPanel.title')} icon={<PlusSquare size={19} />}
      action={canEdit && <button className="btn gold sm" disabled={!dirty || action.busy} onClick={save}>{t('products.addonsPanel.save')}</button>}>
      <p className="muted small">
        {product.kind === 'PARENT' ? t('products.addonsPanel.parentHint') : t('products.addonsPanel.itemHint')}
        {' '}{t('products.addonsPanel.groupsHint')}{' '}
        <Link className="link" to="/products/addons">{t('products.addonsPanel.manage')}</Link>
      </p>
      <ErrorNote error={all.error || action.error} />
      {all.loading && !all.data ? <Loading /> : options.length === 0 ? <Empty title={t('products.addonsPanel.emptyTitle')} text={t('products.addonsPanel.emptyText')} /> : (
        <ul className="check-list">
          {options.map(g => (
            <li key={g.id}>
              <label className="check">
                <input type="checkbox" checked={selected.includes(g.id)} disabled={!canEdit} onChange={() => toggle(g.id)} />
                <span>
                  {g.name}{!g.active && <em className="muted"> {t('products.addonsPanel.inactive')}</em>}
                  <span className="muted small"> · {ruleSummary(g, t)} · {g.addons.map(a => a.name).join(', ') || t('products.addonsPanel.noAddons')}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
