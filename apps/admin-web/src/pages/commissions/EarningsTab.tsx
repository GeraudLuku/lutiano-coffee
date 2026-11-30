import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { earningsApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, LabelPill, Pager, Panel, TitleCell, ListState } from '../../components/ui';
import { date, dateTime, monthYear, xaf } from '../../utils/format';

/** Monthly earning periods; open ones are calculated live, finalised ones are frozen. */
export function EarningsTab() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => earningsApi.periods({ page, size }), []);
  const statusLabels: Record<string, [string, string]> = { OPEN: [t('commissions.period.open'), 'blue'], FINALIZED: [t('commissions.period.finalized'), 'green'] };
  return (
    <Panel title={t('commissions.earnings.title')}>
      <p className="muted small">{t('commissions.earnings.note')}</p>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('commissions.earnings.empty') }}>
        <DataTable rows={items} rowKey={p => p.id} onRowClick={p => nav(`/commissions/periods/${p.id}`)} columns={[
          { header: t('commissions.earnings.colPeriod'), cell: p => <TitleCell title={monthYear(p.starts_on)}
              sub={`${date(p.starts_on)} – ${date(p.ends_on)}`} /> },
          { header: t('commissions.earnings.colStatus'), cell: p => <TitleCell title={<LabelPill map={statusLabels} value={p.status} />} sub={p.finalized_at ? `${p.finalized_by_name ?? ''} ${dateTime(p.finalized_at)}` : undefined} /> },
          { header: t('commissions.earnings.colTotal'), align: 'right', cell: p => (p.status === 'FINALIZED' ? xaf(p.total_xaf ?? 0) : <span className="muted">{t('commissions.earnings.openDetails')}</span>) },
          { header: t('commissions.earnings.colPayable'), align: 'right', cell: p => (p.status === 'FINALIZED' ? <b>{xaf(p.payable_xaf ?? 0)}</b> : '—') },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
