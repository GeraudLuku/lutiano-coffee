import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Download, Grid2x2, Layers, LayoutGrid, List, Plus, Upload, XCircle } from 'lucide-react';
import { categoriesApi, productsApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useDebouncedState } from '../../hooks/useDebounced';
import { useAction } from '../../hooks/useAction';
import { DataTable, Empty, ErrorNote, FilterBar, Loading, PageHeader, Pager, Panel, Pill, SearchInput, SelectFilter, StatCard, StatRow, TitleCell } from '../../components/ui';
import { ProductThumb, StatusPill } from '../../components/domain';
import { num } from '../../utils/format';
import { centralUnits, priceLabel, variantsLabel } from '../../utils/catalog';
import { saveFile, toCsv } from '../../utils/files';
import { ProductCard } from './ProductCard';
import { ImportProductsModal } from './ImportProductsModal';
import { toast } from '../../components/ui';

export function ProductsListPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { can } = useAuth();
  const categories = useLoad(() => categoriesApi.list(), []);
  const [q, setQ, search] = useDebouncedState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  // The catalogue shows simple products and parents; variants appear inside their parent (search also matches variant SKUs).
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery(
    (page, size) => productsApi.list({ view: 'catalog', q: search, category, active: status, page, size }), [search, category, status]);
  const exporting = useAction();
  const [importing, setImporting] = useState(false);
  const open = (id: string) => nav(`/products/${id}`);
  const yn = (v: boolean) => (v ? t('products.list.yes') : t('products.list.no'));

  const exportCsv = () => exporting.run(async () => saveFile(toCsv((await productsApi.all('sellable')).map(p => ({ ...p, track_stock: yn(p.track_stock), active: yn(p.active) })),
    [['sku', t('products.list.csvSku')], ['name', t('products.list.csvName')], ['category', t('products.list.csvCategory')], ['unit', t('products.list.csvUnit')],
      ['price_xaf', t('products.list.csvPrice')], ['track_stock', t('products.list.csvTracks')], ['central_quantity', t('products.list.csvCentral')],
      ['low_stock_threshold', t('products.list.csvThreshold')], ['active', t('products.list.csvActive')]]), 'lutiano-products.csv'));

  return (
    <>
      <PageHeader title={t('products.list.title')} subtitle={t('products.list.subtitle')} crumbs={[[t('products.list.crumbProducts')]]}
        actions={<>
          {can('ADMIN') && <button className="btn" onClick={() => setImporting(true)}><Upload size={16} />{t('products.list.import')}</button>}
          <button className="btn" onClick={exportCsv} disabled={exporting.busy}><Download size={16} />{exporting.busy ? t('products.list.exporting') : t('products.list.export')}</button>
          {can('ADMIN') && <button className="btn gold" onClick={() => nav('/products/new')}><Plus size={18} />{t('products.list.addProduct')}</button>}
        </>} />
      <ErrorNote error={error || categories.error || exporting.error} retry={reload} />
      <StatRow>
        <StatCard tone="amber" icon={<Grid2x2 size={20} />} value={num(summary?.products ?? 0)} label={t('products.list.totalProducts')} />
        <StatCard tone="green" icon={<Layers size={20} />} value={num(summary?.variants ?? 0)} label={t('products.list.totalVariants')} />
        <StatCard tone="blue" icon={<CheckCircle2 size={20} />} value={num(summary?.active ?? 0)} label={t('products.list.activeProducts')} />
        <StatCard tone="red" icon={<XCircle size={20} />} value={num(summary?.inactive ?? 0)} label={t('products.list.inactiveProducts')} />
      </StatRow>
      <div className="toolbar">
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder={t('products.list.searchPlaceholder')} />
          <SelectFilter label={t('products.list.category')} value={category} onChange={setCategory} allLabel={t('products.list.allCategories')}
            options={(categories.data ?? []).map(c => [c.name, c.name])} />
          <SelectFilter label={t('products.list.status')} value={status} onChange={setStatus} allLabel={t('products.list.allStatus')}
            options={[['true', t('products.list.active')], ['false', t('products.list.inactive')]]} />
        </FilterBar>
        <div className="seg" role="group" aria-label={t('products.list.view')}>
          <button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label={t('products.list.gridView')} aria-pressed={view === 'grid'}><LayoutGrid size={17} /></button>
          <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label={t('products.list.listView')} aria-pressed={view === 'list'}><List size={17} /></button>
        </div>
      </div>
      {loading && !data ? <Loading /> : items.length === 0 ? <Panel><Empty title={t('products.list.emptyTitle')} text={t('products.list.emptyText')} /></Panel>
        : view === 'grid' ? <div className="product-grid">{items.map(p => <ProductCard key={p.id} product={p} onOpen={() => open(p.id)} />)}</div>
        : (
          <Panel>
            <DataTable rows={items} rowKey={p => p.id} onRowClick={p => open(p.id)} columns={[
              { header: t('products.list.product'), cell: p => <TitleCell lead={<ProductThumb url={p.image_url} size={40} />} title={p.name} sub={p.sku} /> },
              { header: t('products.list.category'), cell: p => <Pill tone="purple">{p.category}</Pill> },
              { header: t('products.list.variantsUnit'), cell: p => variantsLabel(p) || '—' },
              { header: t('products.list.price'), align: 'right', cell: p => priceLabel(p) },
              { header: t('products.list.centralStock'), align: 'right', cell: p => (p.track_stock || p.kind === 'PARENT' ? num(centralUnits(p)) : t('products.list.notTracked')) },
              { header: t('products.list.status'), cell: p => <StatusPill active={p.active} /> },
            ]} />
          </Panel>
        )}
      <Pager {...pager} />
      {importing && <ImportProductsModal onClose={() => setImporting(false)} onDone={() => { setImporting(false); toast(t('products.list.imported')); reload(); }} />}
    </>
  );
}
