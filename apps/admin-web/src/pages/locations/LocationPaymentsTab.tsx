import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard } from 'lucide-react';
import { paymentsApi } from '../../api/services';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, Pager, Panel, TitleCell, ListState } from '../../components/ui';
import { MethodPill, PaymentStatusPill } from '../payments/PaymentBadges';
import { dateTime, xaf } from '../../utils/format';

/** Payments taken at one location, newest first. */
export function LocationPaymentsTab({ operationId }: { operationId: string }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => paymentsApi.list({ operationId, page, size }), [operationId]);
  return (
    <Panel title={t('locations.payments.title')} icon={<CreditCard size={19} />} action={<Link className="link" to={`/payments?operation=${operationId}`}>{t('locations.payments.openPayments')}</Link>}>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('locations.payments.empty') }}>
        <DataTable rows={items} rowKey={p => p.id} onRowClick={p => nav(`/payments/${p.id}`)} columns={[
          { header: t('locations.payments.payment'), cell: p => <TitleCell title={p.reference} sub={dateTime(p.created_at)} /> },
          { header: t('locations.payments.sale'), cell: p => <Link className="link" to={`/sales/${p.sale_id}`} onClick={e => e.stopPropagation()}>{p.sale_reference}</Link> },
          { header: t('locations.payments.method'), cell: p => <MethodPill code={p.method} label={p.method_label} /> },
          { header: t('locations.payments.amount'), align: 'right', cell: p => <b>{xaf(p.amount_xaf)}</b> },
          { header: t('locations.payments.status'), cell: p => <PaymentStatusPill status={p.status} /> },
        ]} />
      </ListState>
      <Pager {...pager} />
    </Panel>
  );
}
