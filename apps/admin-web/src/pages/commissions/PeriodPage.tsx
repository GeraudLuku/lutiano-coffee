import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Award, Coins, Lock, Scale, Wallet } from 'lucide-react';
import { earningsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ConfirmDialog, ErrorNote, LabelPill, Loading, Note, PageHeader, Pager, Panel, StatCard, StatRow } from '../../components/ui';
import { date, dateTime, monthYear, num, signedXaf, xaf } from '../../utils/format';
import { StatementsTable } from './StatementsTable';

/** One earning period: totals and every seller's statement; finalise once the month has ended. */
export function PeriodPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { data: p, error, loading, reload } = useLoad(() => earningsApi.period(id!), [id]);
  const sellers = usePagedQuery((page, size) => earningsApi.periodSellers(id!, { page, size }), [id, p?.status]);
  const [confirming, setConfirming] = useState(false);
  const action = useAction();
  if (loading && !p) return <Loading />;
  if (!p) return <ErrorNote error={error} retry={reload} />;
  const month = monthYear(p.starts_on);
  const open = p.status === 'OPEN';
  const statusLabels: Record<string, [string, string]> = { OPEN: [t('commissions.period.open'), 'blue'], FINALIZED: [t('commissions.period.finalized'), 'green'] };
  return (
    <>
      <PageHeader title={t('commissions.period.title', { month })} badge={<LabelPill map={statusLabels} value={p.status} />}
        subtitle={`${date(p.starts_on)} – ${date(p.ends_on)}${p.finalized_at ? t('commissions.period.finalizedBy', { date: dateTime(p.finalized_at), name: p.finalized_by_name }) : ''}`}
        crumbs={[[t('commissions.page.crumb'), '/commissions'], [t('commissions.period.crumbEarnings'), '/commissions?tab=earnings'], [month]]}
        actions={p.can_finalize && <button className="btn gold" onClick={() => setConfirming(true)}><Lock size={16} />{t('commissions.period.finalise')}</button>} />
      {open && <Note>{p.can_finalize ? t('commissions.period.readyNote') : t('commissions.period.runningNote')}</Note>}
      <StatRow five>
        <StatCard tone="amber" icon={<Coins size={20} />} value={xaf(p.totals.commission_xaf)} label={t('commissions.period.kpiCommissions')} />
        <StatCard tone="purple" icon={<Award size={20} />} value={xaf(p.totals.bonus_xaf)} label={t('commissions.period.kpiBonuses')} />
        <StatCard tone="blue" icon={<Scale size={20} />} value={signedXaf(p.totals.adjustments_xaf)} label={t('commissions.period.kpiAdjustments')} />
        <StatCard tone="navy" icon={<Wallet size={20} />} value={xaf(p.totals.total_xaf)} label={t('commissions.period.kpiTotal')} />
        <StatCard tone="green" icon={<Wallet size={20} />} value={xaf(p.totals.payable_xaf)} label={t('commissions.period.kpiPayable', { sellers: num(p.totals.sellers) })} />
      </StatRow>
      <Panel title={t('commissions.period.statements')}>
        <ErrorNote error={sellers.error} retry={sellers.reload} />
        {sellers.items.length ? <StatementsTable rows={sellers.items} /> : !sellers.loading && <p className="muted">{t('commissions.period.noEarnings')}</p>}
        <Pager {...sellers.pager} />
      </Panel>
      {confirming && (
        <ConfirmDialog title={t('commissions.period.confirmTitle', { month })} confirmLabel={t('commissions.period.confirm')} busy={action.busy} onClose={() => setConfirming(false)}
          onConfirm={async () => { if (await action.run(() => earningsApi.finalize(p.id), t('commissions.period.finalised', { month }))) { setConfirming(false); reload(); } }}>
          <p>{t('commissions.period.confirmBody')}</p>
          <ErrorNote error={action.error} />
        </ConfirmDialog>
      )}
    </>
  );
}
