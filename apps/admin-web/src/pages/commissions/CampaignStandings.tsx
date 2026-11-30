import { useTranslation } from 'react-i18next';
import { campaignsApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, ListState, Modal, Pager } from '../../components/ui';
import { date, xaf } from '../../utils/format';
import type { Campaign } from '../../types/models';

/** Every seller the campaign reaches, with net sales so far and the bonus they would get now. */
export function CampaignStandings({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const { t } = useTranslation();
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => campaignsApi.standings(campaign.id, { page, size }), [campaign.id]);
  return (
    <Modal title={t('commissions.campaigns.standingsTitle', { name: campaign.name, from: date(campaign.starts_on), to: date(campaign.ends_on) })} onClose={onClose}>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('commissions.campaigns.standingsEmptyTitle'), text: t('commissions.campaigns.standingsEmptyText') }}>
        <DataTable rows={items} rowKey={s => s.seller_id} columns={[
          { header: t('commissions.campaigns.colSeller'), cell: s => s.seller_name },
          { header: t('commissions.campaigns.colNetSales'), cell: s => xaf(s.sales_xaf) },
          { header: campaign.settled ? t('commissions.campaigns.colBonus') : t('commissions.campaigns.colBonusNow'), cell: s => (s.bonus_xaf ? xaf(s.bonus_xaf) : '—') },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Modal>
  );
}
