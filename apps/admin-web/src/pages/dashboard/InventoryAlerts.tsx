import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, TriangleAlert } from 'lucide-react';
import { inventoryApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Loading, Panel, Pill } from '../../components/ui';
import { ProductThumb } from '../../components/domain';

const SHOWN = 4;

/** Products at or below their threshold (the open stock alerts), lowest first, with where they are low. */
export function InventoryAlerts() {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useLoad(() => inventoryApi.reorder({ size: SHOWN }), []);
  return (
    <Panel title={t('dashboard.inventory.title')} icon={<TriangleAlert size={19} />} action={<Link className="link" to="/inventory?tab=reorder">{t('dashboard.inventory.view')} <ArrowRight size={15} /></Link>}>
      <ErrorNote error={error} retry={reload} />
      {loading && !data ? <Loading /> : !data?.items.length ? <p className="muted pad">{t('dashboard.inventory.none')}</p> : (
        <ul className="stock-list">
          {data.items.map(a => (
            <li key={`${a.operation_id}-${a.product_id}`}>
              <ProductThumb url={a.image_url} />
              <div><Link className="link" to={`/products/${a.product_id}`}>{a.name}</Link><small>{a.sku} · {a.operation_name}</small></div>
              <Pill tone={a.quantity <= 0 ? 'red' : 'amber'}>{a.quantity <= 0 ? t('dashboard.inventory.outOfStock') : t('dashboard.inventory.unitsLeft', { count: Number(a.quantity) })}</Pill>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
