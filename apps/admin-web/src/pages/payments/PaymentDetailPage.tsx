import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { History, Info, Receipt } from 'lucide-react';
import { paymentsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Facts, Loading, Note, PageHeader, Panel } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { MethodPill, PaymentStatusPill } from './PaymentBadges';
import { PaymentEventsList } from './PaymentEventsList';

export function PaymentDetailPage() {
  const { t } = useTranslation();
  const d = 'payments.detail';
  const { id } = useParams();
  const { data: p, error, loading, reload } = useLoad(() => paymentsApi.get(id!), [id]);
  if (loading && !p) return <Loading />;
  if (!p) return <ErrorNote error={error} retry={reload} />;
  const cash = p.method === 'CASH';
  return (
    <>
      <PageHeader title={p.reference} badge={<PaymentStatusPill status={p.status} />} subtitle={t(`${d}.recorded`, { date: dateTime(p.created_at) })}
        crumbs={[[t('payments.list.crumb'), '/payments'], [p.reference]]} />
      {p.amount_xaf !== p.sale_total_xaf && <Note tone="warn">{t(`${d}.mismatch`, { paid: xaf(p.amount_xaf), total: xaf(p.sale_total_xaf) })}</Note>}
      <div className="grid-2">
        <Panel title={t(`${d}.info`)} icon={<Info size={19} />}>
          <Facts items={[
            [t(`${d}.method`), <MethodPill code={p.method} label={p.method_label} />], [t(`${d}.amount`), <b>{xaf(p.amount_xaf)}</b>], [t(`${d}.currency`), p.currency],
            [t(`${d}.status`), <PaymentStatusPill status={p.status} />],
            [t(`${d}.confirmed`), p.confirmed_at ? t(`${d}.confirmedBy`, { date: dateTime(p.confirmed_at), name: p.confirmed_by_name ?? '' }) : t(`${d}.notConfirmed`)],
            ...(cash
              ? [[t(`${d}.cashReceived`), p.cash_received_xaf == null ? '—' : xaf(p.cash_received_xaf)], [t(`${d}.changeGiven`), p.change_xaf == null ? '—' : xaf(p.change_xaf)]] as [string, string][]
              : [[t(`${d}.providerRef`), p.provider_reference ?? '—'], [t(`${d}.payerAccount`), p.payer_account ?? '—'], [t(`${d}.merchantAccount`), p.merchant_account ?? '—']] as [string, string][]),
          ]} />
        </Panel>
        <Panel title={t(`${d}.sale`)} icon={<Receipt size={19} />}>
          <Facts items={[
            [t(`${d}.sale`), <Link className="link" to={`/sales/${p.sale_id}`}>{p.sale_reference}</Link>], [t(`${d}.saleTotal`), xaf(p.sale_total_xaf)],
            [t(`${d}.salesLocation`), <Link className="link" to={`/locations/${p.operation_id}`}>{p.operation_name} ({p.operation_code})</Link>],
            [t(`${d}.seller`), <Link className="link" to={`/users/${p.seller_id}`}>{p.seller_name}</Link>],
          ]} />
        </Panel>
      </div>
      <Panel title={t(`${d}.history`)} icon={<History size={19} />}><PaymentEventsList events={p.events ?? []} /></Panel>
    </>
  );
}
