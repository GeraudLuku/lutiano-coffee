import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award } from 'lucide-react';
import { productsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { DataTable, ErrorNote, Loading, Note, Panel, Pill, TitleCell } from '../../components/ui';
import { earningsLabels, sharedLabels } from '../../i18n/shared';
import { xaf } from '../../utils/format';

/** What buying or selling one unit earns: loyalty points for the customer, commission for each seller role. Rules are set in Loyalty and Commissions. */
export function RewardsTab({ productId }: { productId: string }) {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useLoad(() => productsApi.rewards(productId), [productId]);
  if (loading && !data) return <Loading />;
  return (
    <Panel title={t('products.detail.tabRewards')} icon={<Award size={19} />}>
      <ErrorNote error={error} retry={reload} />
      <Note>{t('products.rewards.note')}{' '}
        <Link className="link" to="/loyalty?tab=rules">{t('products.rewards.loyaltyLink')}</Link>{t('products.rewards.and')}<Link className="link" to="/commissions?tab=rules">{t('products.rewards.commissionLink')}</Link>.</Note>
      <DataTable rows={data ?? []} rowKey={r => r.product_id} columns={[
        { header: t('products.rewards.item'), cell: r => <TitleCell title={r.variant_name ?? r.name} sub={r.sku} /> },
        { header: t('products.rewards.price'), align: 'right', cell: r => xaf(r.price_xaf) },
        { header: t('products.rewards.points'), align: 'right', cell: r => (r.loyalty_eligible ? <b>{t('products.rewards.pts', { count: Number(r.loyalty_points) })}</b> : <Pill tone="grey">{t('products.rewards.notEligible')}</Pill>) },
        ...(['FIXED_POS_BARISTA', 'MOBILE_BARISTA', 'MARKET_AGENT'] as const).map(role => ({
          header: sharedLabels(t).sellerRole(role), align: 'right' as const,
          cell: (r: NonNullable<typeof data>[number]) => { const c = r.commission.find(x => x.seller_role === role); return c?.basis && c.rate != null ? earningsLabels(t).rateLabel(c.basis, c.rate) : <span className="muted">—</span>; },
        })),
      ]} />
    </Panel>
  );
}
