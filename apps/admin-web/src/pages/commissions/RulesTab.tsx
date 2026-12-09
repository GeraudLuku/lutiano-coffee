import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { commissionsApi, productsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { usePaged } from '../../hooks/usePaged';
import { DataTable, Empty, ErrorNote, Loading, Pager, Panel, SearchInput, TitleCell } from '../../components/ui';
import { useEarningsLabels, useSharedLabels } from '../../i18n/shared';
import { matches } from '../../utils/text';
import type { CommissionRule, Product, SellerRole } from '../../types/models';
import { RuleModal } from './RuleModal';
import { SELLER_ROLES as ROLES } from '../../utils/codes';

/** Commission matrix: one rule per product and seller role. Variants without their own rule use their parent's. */
export function RulesTab() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const E = useEarningsLabels();
  const data = useLoad(async () => {
    const [products, rules] = await Promise.all([productsApi.all('all'), commissionsApi.rules()]);
    return { products: products.filter(p => p.active), rules };
  }, []);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<{ product: Product; role: SellerRole; rule?: CommissionRule } | null>(null);
  const rows = (data.data?.products ?? []).filter(p => matches(q, p.name, p.sku, p.category));
  const { items, pager } = usePaged(rows);
  const ruleOf = (productId: string, role: SellerRole) => data.data?.rules.find(r => r.product_id === productId && r.seller_role === role);
  const parentOf = (p: Product) => data.data?.products.find(x => x.id === p.parent_id);

  return (
    <Panel title={t('commissions.rules.title')} action={<SearchInput value={q} onChange={setQ} placeholder={t('commissions.rules.search')} />}>
      <p className="muted small">{t('commissions.rules.hint')}</p>
      <ErrorNote error={data.error} retry={data.reload} />
      {data.loading && !data.data ? <Loading /> : !rows.length ? <Empty title={t('commissions.rules.empty')} /> : (
        <DataTable rows={items} rowKey={p => p.id} columns={[
          { header: t('commissions.rules.product'), cell: p => <TitleCell title={p.name} sub={p.kind === 'PARENT' ? t('commissions.rules.appliesToVariants') : p.sku} /> },
          ...ROLES.map(role => ({
            header: S.sellerRole(role), cell: (p: Product) => {
              const own = ruleOf(p.id, role), inherited = !own && p.parent_id ? ruleOf(p.parent_id, role) : undefined;
              return (
                <button className={`rate-cell ${own ? 'set' : inherited ? 'inherited' : ''}`} onClick={() => setEditing({ product: p, role, rule: own })}>
                  {own ? E.rateLabel(own.basis, own.rate) : inherited ? <>{E.rateLabel(inherited.basis, inherited.rate)}<small>{t('commissions.rules.fromParent', { name: parentOf(p)?.name ?? t('commissions.rules.parent') })}</small></> : t('commissions.rules.notSet')}
                </button>
              );
            },
          })),
        ]} />
      )}
      <Pager {...pager} />
      {editing && <RuleModal {...editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); data.reload(); }} />}
    </Panel>
  );
}
