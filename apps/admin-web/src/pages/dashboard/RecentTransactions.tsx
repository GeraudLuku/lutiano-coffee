import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Receipt } from 'lucide-react';
import { salesApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { DataTable, ErrorNote, Panel, TitleCell, ListState } from '../../components/ui';
import { CompletedPill, TypePill } from '../../components/domain';
import { dateTime, xaf } from '../../utils/format';
import { paymentName } from '../../i18n/labels';

const LATEST = 5;

/** The latest sales across all locations. */
export function RecentTransactions() {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useLoad(() => salesApi.list({ page: 1, size: LATEST }), []);
  const x = 'dashboard.transactions';
  return (
    <Panel title={t(`${x}.title`)} icon={<Receipt size={19} />} action={<Link className="link" to="/sales">{t(`${x}.viewAll`)} <ArrowRight size={15} /></Link>}>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={data?.items ?? []} empty={{ title: t(`${x}.empty`) }}>
        <div className="compact-table"><DataTable rows={data?.items ?? []} rowKey={s => s.id} columns={[
          { header: '#', cell: s => <Link className="link" to={`/sales/${s.id}`}>{s.reference}</Link> },
          { header: t(`${x}.colDate`), cell: s => dateTime(s.created_at).replace(',', '') },
          { header: t(`${x}.colLocation`), cell: s => <TitleCell title={s.operation_name ?? '—'} sub={<TypePill type={s.operation_type} />} /> },
          { header: t(`${x}.colAmount`), align: 'right', cell: s => xaf(s.total_xaf) },
          { header: t(`${x}.colPayment`), cell: s => paymentName(t, s.payment_method ?? '') },
          { header: t(`${x}.colStatus`), cell: () => <CompletedPill /> },
        ]} /></div>
      </ListState>
    </Panel>
  );
}
