import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award, Coins, Scale, Wallet } from 'lucide-react';
import { earningsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { DataTable, Empty, ErrorNote, Kpi, KpiRow, Loading, Panel } from '../../components/ui';
import { monthYear, num, signedXaf, xaf } from '../../utils/format';
import { StatementsTable } from './StatementsTable';

/** The current month so far (live): what sellers have earned and where commission comes from. */
export function OverviewTab() {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useLoad(() => earningsApi.overview(), []);
  if (loading && !data) return <Loading />;
  if (!data) return <ErrorNote error={error} retry={reload} />;
  const totals = data.period.totals;
  const month = monthYear(data.period.starts_on);
  return (
    <>
      <KpiRow>
        <Kpi tone="gold" icon={<Coins size={22} />} value={xaf(totals.commission_xaf)} label={t('commissions.overview.kpiCommissions', { month })} />
        <Kpi tone="purple" icon={<Award size={22} />} value={xaf(totals.bonus_xaf)} label={t('commissions.overview.kpiBonuses')} />
        <Kpi tone="blue" icon={<Scale size={22} />} value={signedXaf(totals.adjustments_xaf)} label={t('commissions.overview.kpiAdjustments')} />
        <Kpi tone="green" icon={<Wallet size={22} />} value={xaf(totals.payable_xaf)} label={t('commissions.overview.kpiPayable', { sellers: num(totals.sellers) })} to={`/commissions/periods/${data.period.id}`} />
      </KpiRow>
      <div className="grid-form wide-left">
        <Panel title={t('commissions.overview.topEarners')} action={<Link className="link" to={`/commissions/periods/${data.period.id}`}>{t('commissions.overview.allSellers')}</Link>}>
          {data.topEarners.length ? <StatementsTable rows={data.topEarners} /> : <Empty title={t('commissions.overview.noEarnings')} />}
        </Panel>
        <Panel title={t('commissions.overview.byProduct')}>
          {data.topProducts.length ? (
            <DataTable rows={data.topProducts} rowKey={p => p.product_name} columns={[
              { header: t('commissions.overview.colProduct'), cell: p => <b>{p.product_name}</b> },
              { header: t('commissions.overview.colUnits'), align: 'right', cell: p => num(p.units) },
              { header: t('commissions.overview.colCommission'), align: 'right', cell: p => xaf(p.commission_xaf) },
            ]} />
          ) : <Empty title={t('commissions.overview.noCommission')} />}
        </Panel>
      </div>
    </>
  );
}
