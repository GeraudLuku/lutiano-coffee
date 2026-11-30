import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ban, BadgePercent, Boxes, Check, History, Info, Layers, Package, Pencil, Receipt, Star, Wallet } from 'lucide-react';
import { productsApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { DataTable, ErrorNote, Facts, Loading, PageHeader, Panel, Pill, StatCard, StatRow, Tabs, TitleCell } from '../../components/ui';
import { PagedActivity, ProductImage, StatusPill, StockPill } from '../../components/domain';
import { date, dateTime, num, xaf } from '../../utils/format';
import { centralUnits, priceLabel } from '../../utils/catalog';
import type { ProductDetail } from '../../types/models';
import { VariantsPanel } from './VariantsPanel';
import { AddonsPanel } from './AddonsPanel';
import { PriceHistoryTable } from './PriceHistoryTable';
import { RewardsTab } from './RewardsTab';
import { PerformanceTab } from './PerformanceTab';

type Tab = 'overview' | 'variants' | 'addons' | 'stock' | 'rewards' | 'performance' | 'prices' | 'activity';

/** Product Details (design: Product Catalog board, panel 3). */
export function ProductDetailPage() {
  const { t } = useTranslation();
  const yesNo = (v: boolean) => (v ? <Pill tone="green">{t('products.detail.yes')}</Pill> : <Pill tone="grey">{t('products.detail.no')}</Pill>);
  const { id } = useParams();
  const nav = useNavigate();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data: p, error, loading, reload } = useLoad(() => productsApi.get(id!), [id]);
  const action = useAction();
  const admin = can('ADMIN');

  if (loading && !p) return <Loading />;
  if (!p) return <ErrorNote error={error} retry={reload} />;
  const parent = p.kind === 'PARENT', variant = p.kind === 'VARIANT';
  const tabs: [Tab, string][] = [
    ['overview', t('products.detail.tabOverview')],
    ...(parent ? [['variants', t('products.detail.tabVariants', { count: p.variants.length })] as [Tab, string]] : []),
    ...(!variant ? [['addons', t('products.detail.tabAddons', { count: p.addon_ids.length })] as [Tab, string]] : []),
    ['stock', t('products.detail.tabInventory')], ['rewards', t('products.detail.tabRewards')], ['performance', t('products.detail.tabPerformance')],
    ['prices', t('products.detail.tabPrices')], ['activity', t('products.detail.tabActivity')],
  ];
  const tab = (params.get('tab') as Tab) && tabs.some(x => x[0] === params.get('tab')) ? (params.get('tab') as Tab) : 'overview';
  const setTab = (x: Tab) => setParams({ tab: x }, { replace: true });

  async function toggle() {
    if (await action.run(() => productsApi.setActive(p!.id, !p!.active), p!.active ? t('products.detail.deactivated') : t('products.detail.activated'))) reload();
  }

  return (
    <>
      <PageHeader crumbs={[[t('products.list.crumbProducts'), '/products'], ...(variant && p.parent_id ? [[p.parent_name ?? t('products.detail.product'), `/products/${p.parent_id}`] as [string, string]] : []), [variant ? p.variant_name ?? p.name : p.name]]} />
      <ErrorNote error={action.error} />
      <section className="panel product-head">
        <ProductImage url={p.image_url} />
        <div>
          <h1>{p.name} <StatusPill active={p.active} /></h1>
          {variant && <p>{t('products.detail.variantOf', { name: '' })}<Link className="link" to={`/products/${p.parent_id}`}>{p.parent_name}</Link>{p.parent_active === false && t('products.detail.parentInactive')}</p>}
          <p>{p.description ?? t('products.detail.noDescription')}</p>
          <div className="row">
            <Pill tone="purple">{p.category}</Pill>
            <span className="muted">{parent ? t('products.detail.baseSku') : t('products.detail.sku')}: {p.sku}</span>
            {p.unit && <span className="muted">{t('products.detail.unit', { unit: p.unit })}</span>}
            <span className="muted">{t('products.detail.created', { date: date(p.created_at) })}</span>
          </div>
        </div>
        {admin && (
          <div className="header-actions">
            {variant
              ? <button className="btn" onClick={() => nav(`/products/${p.parent_id}?tab=variants`)}><Pencil size={16} />{t('products.detail.editInParent')}</button>
              : <button className="btn" onClick={() => nav(`/products/${p.id}/edit`)}><Pencil size={16} />{t('products.detail.editProduct')}</button>}
            <button className={p.active ? 'btn danger' : 'btn'} onClick={toggle} disabled={action.busy}>
              {p.active ? <><Ban size={16} />{t('products.detail.deactivate')}</> : <><Check size={16} />{t('products.detail.activate')}</>}</button>
          </div>
        )}
      </section>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />

      {tab === 'overview' && (
        <>
          <StatRow>
            <StatCard tone="green" icon={<Package size={20} />} value={num(p.stats.units_sold)} label={t('products.detail.unitsSold')} />
            <StatCard tone="blue" icon={<Wallet size={20} />} value={xaf(p.stats.revenue_xaf)} label={t('products.detail.revenue')} />
            <StatCard tone="purple" icon={<BadgePercent size={20} />} value={xaf(p.stats.commission_xaf)} label={t('products.detail.commissionGenerated')} />
            <StatCard tone="red" icon={<Star size={20} />} value={num(p.stats.points_awarded)} label={t('products.detail.pointsAwarded')} />
          </StatRow>
          <div className="grid-2">
            <Panel title={t('products.detail.productInfo')} icon={<Info size={19} />}>
              <Facts items={[
                [t('products.detail.category'), p.category], [parent ? t('products.detail.baseSku') : t('products.detail.sku'), p.sku], [t('products.detail.unitLabel'), p.unit ?? '—'],
                [t('products.detail.price'), parent ? priceLabel(p) : <b>{xaf(p.price_xaf)}</b>],
                [t('products.detail.variants'), parent ? t('products.detail.required') : variant ? t('products.detail.variantOfShort', { name: p.parent_name }) : t('products.detail.noneSingle')],
                [t('products.detail.stockTracking'), parent
                  ? t('products.detail.defaultTracked', { state: p.track_stock ? t('products.detail.tracked') : t('products.detail.notTracked') })
                  : yesNo(p.track_stock)],
                ...(!parent && p.track_stock ? [[t('products.detail.centralStock'), <StockPill quantity={p.central_quantity} threshold={p.low_stock_threshold} />] as [string, JSX.Element]] : []),
                [t('products.detail.lowThreshold'), t('products.detail.unitsSuffix', { count: Number(p.low_stock_threshold) })],
                [t('products.detail.loyaltyPoints'), yesNo(p.loyalty_eligible)], [t('products.detail.promotions'), yesNo(p.promotion_eligible)],
                [t('products.detail.status'), <StatusPill active={p.active} />], [t('products.detail.lastUpdated'), p.updated_at ? dateTime(p.updated_at) : '—'],
              ]} />
            </Panel>
            {parent ? <VariantSummary product={p} onOpen={() => setTab('variants')} /> : (
              <Panel title={t('products.detail.sales')} icon={<Receipt size={19} />}>
                <Facts items={[
                  [t('products.detail.unitsSoldShort'), num(p.stats.units_sold)], [t('products.detail.transactions'), num(p.stats.transactions)],
                  [t('products.detail.revenueInclAddons'), xaf(p.stats.revenue_xaf)]]} />
              </Panel>
            )}
          </div>
        </>
      )}
      {tab === 'variants' && parent && <VariantsPanel product={p} canEdit={admin} onChanged={reload} />}
      {tab === 'addons' && !variant && <AddonsPanel product={p} canEdit={admin} onChanged={reload} />}
      {tab === 'rewards' && <RewardsTab productId={p.id} />}
      {tab === 'performance' && <PerformanceTab productId={p.id} parent={parent} />}
      {tab === 'stock' && <Panel title={t('products.detail.stockByLocation')} icon={<Boxes size={19} />}><StockByLocation product={p} /></Panel>}
      {tab === 'prices' && <Panel title={t('products.detail.tabPrices')} icon={<History size={19} />}><PriceHistoryTable productId={p.id} showVariant={parent} /></Panel>}
      {tab === 'activity' && <Panel title={t('products.detail.changeHistory')} icon={<Info size={19} />}><PagedActivity entityType="product" entityId={p.id} /></Panel>}
    </>
  );
}

function VariantSummary({ product, onOpen }: { product: ProductDetail; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <Panel title={t('products.detail.variantSummary')} icon={<Layers size={19} />} action={<button className="link" onClick={onOpen}>{t('products.detail.manageVariants')}</button>}>
      {product.variants.length === 0 ? <p className="muted pad">{t('products.detail.noVariantsYet')}</p> : (
        <DataTable rows={product.variants} rowKey={v => v.id} columns={[
          { header: t('products.detail.variant'), cell: v => v.variant_name },
          { header: t('products.detail.price'), align: 'right', cell: v => xaf(v.price_xaf) },
          { header: t('products.detail.stock'), align: 'right', cell: v => (v.track_stock ? num(v.central_quantity) : '—') },
          { header: t('products.detail.status'), cell: v => <StatusPill active={v.active} /> },
        ]} />
      )}
      <p className="muted small">{t('products.detail.totalCentral', { count: Number(centralUnits(product)) })}</p>
    </Panel>
  );
}

function StockByLocation({ product }: { product: ProductDetail }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  if (!product.stock.length) return <p className="muted pad">{t('products.detail.noStockYet')}</p>;
  const showVariant = product.kind === 'PARENT';
  return (
    <DataTable rows={product.stock} rowKey={r => r.operation_id + r.product_id} onRowClick={r => nav(`/locations/${r.operation_id}`)} columns={[
      { header: t('products.detail.location'), cell: r => <TitleCell title={r.operation_name} sub={r.code} /> },
      ...(showVariant ? [{ header: t('products.detail.variantCol'), cell: (r: ProductDetail['stock'][number]) => r.variant_name ?? r.product_name }] : []),
      { header: t('products.detail.available'), align: 'right', cell: r => num(r.quantity) },
      { header: t('products.detail.statusCol'), cell: r => <StockPill quantity={r.quantity} threshold={product.variants.find(v => v.id === r.product_id)?.low_stock_threshold ?? product.low_stock_threshold} /> },
    ]} />
  );
}
