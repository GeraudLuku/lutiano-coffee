import { Link, useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Banknote, Calendar, Coins, CreditCard, Info, Printer, Receipt, RotateCcw, Star, Store, User, Wallet } from 'lucide-react';
import { salesApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { DataTable, ErrorNote, Facts, Loading, PageHeader, Panel, Pill, StatCard, StatRow, TitleCell } from '../../components/ui';
import { CompletedPill, ProductThumb } from '../../components/domain';
import { dateTime, xaf } from '../../utils/format';
import { saveFile } from '../../utils/files';
import { channelName } from '../../i18n/labels';
import { useAuth } from '../../auth/AuthContext';
import { MethodPill, PaymentStatusPill } from '../payments/PaymentBadges';
import { PaymentEventsList } from '../payments/PaymentEventsList';
import { CreateRefundModal } from '../refunds/CreateRefundModal';
import { RefundStatusPill } from '../refunds/RefundStatusPill';
import { refundLabels } from '../../i18n/labels';
import { earningsLabels } from '../../i18n/shared';

const SALE_PAYMENT_TONE: Record<string, string> = { CONFIRMED: 'green', PENDING: 'amber' };

export function SaleDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const salePaymentStatus = (status: string): [string, string] => [
    SALE_PAYMENT_TONE[status] ? t(`sales.paymentStatus.${status}`) : status,
    SALE_PAYMENT_TONE[status] ?? 'grey',
  ];
  const { data: s, error, loading, reload } = useLoad(() => salesApi.get(id!), [id]);
  const receipt = useAction();
  const { can } = useAuth();
  const nav = useNavigate();
  const [refunding, setRefunding] = useState(false);
  if (loading && !s) return <Loading />;
  if (!s) return <ErrorNote error={error} retry={reload} />;
  const committed = s.refunds.filter(r => r.status !== 'REJECTED' && r.status !== 'CANCELLED').reduce((n, r) => n + Number(r.amount_xaf), 0);
  const refundable = Number(s.total_xaf) - committed;
  const printReceipt = () => receipt.run(async () => saveFile(await salesApi.receipt(s.id), `receipt-${s.reference}.pdf`));

  return (
    <>
      <PageHeader title={s.reference} badge={<CompletedPill />} subtitle={t('sales.detail.createdOn', { date: dateTime(s.created_at) })}
        crumbs={[[t('sales.list.title'), '/sales'], [s.reference]]}
        actions={<>
          <button className="btn" onClick={printReceipt} disabled={receipt.busy}><Printer size={16} />{t('sales.detail.printReceipt')}</button>
          {can('ADMIN') && (
            <button className="btn gold" onClick={() => setRefunding(true)} disabled={refundable <= 0} title={refundable <= 0 ? t('sales.detail.fullyRefunded') : undefined}>
              <RotateCcw size={16} />{t('sales.detail.refundSale')}</button>
          )}
        </>} />
      <ErrorNote error={receipt.error} />
      <div className="grid-sale">
        <Panel title={t('sales.detail.transactionInfo')}>
          <Facts withIcons items={[
            [<><Store size={15} />{t('sales.detail.location')}</>, <><Link className="link" to={`/locations/${s.operation_id}`}>{s.operation_name}</Link> ({s.operation_code})</>],
            [<><User size={15} />{t('sales.detail.seller')}</>, s.seller_name],
            [<><Info size={15} />{t('sales.detail.channel')}</>, s.operation_type ? channelName(t, s.operation_type) : '—'],
            [<><User size={15} />{t('sales.detail.customer')}</>, s.customer_id
              ? <>{can('ADMIN') ? <Link className="link" to={`/loyalty/members/${s.customer_id}`}>{s.customer_name}</Link> : s.customer_name} ({s.customer_code})</>
              : <span className="muted">{t('sales.detail.anonymous')}</span>],
            ...(s.loyalty ? [[<><Star size={15} />{t('sales.detail.loyaltyPoints')}</>, <span title={s.loyalty.breakdown ?? undefined}>
              <b className="ok">{t('sales.detail.pointsEarned', { points: s.loyalty.total_points })}</b>{s.loyalty.reversed_points ? <small className="block muted">{t('sales.detail.pointsReversed', { points: s.loyalty.reversed_points })}</small> : null}
              {s.loyalty.breakdown && <small className="block muted">{s.loyalty.breakdown}</small>}</span>] as [JSX.Element, JSX.Element]] : []),
            [<><Wallet size={15} />{t('sales.detail.paymentMethod')}</>, s.payments.length ? <>{s.payments.map(p => <MethodPill key={p.id} code={p.method} label={p.method_label} />)}</> : '—'],
            [<><Receipt size={15} />{t('sales.detail.saleStatus')}</>, <CompletedPill />],
            [<><Banknote size={15} />{t('sales.detail.paymentStatus')}</>, <Pill tone={salePaymentStatus(s.payment_status)[1]}>{salePaymentStatus(s.payment_status)[0]}</Pill>],
          ]} />
        </Panel>
        <Panel title={t('sales.detail.itemsTitle', { count: s.lines.length })}>
          <DataTable rows={s.lines} rowKey={l => String(l.line_no)} columns={[
            { header: t('sales.detail.product'), cell: l => <TitleCell lead={<ProductThumb url={l.image_url} size={38} />} title={l.product_name}
                sub={<>{l.sku}{l.addons?.map(a => <span key={a.addon_id} className="line-addons">+ {a.addon_name} ({xaf(a.unit_price_xaf)})</span>)}</>} /> },
            { header: t('sales.detail.unitPrice'), align: 'right', cell: l => (l.addons_unit_xaf ? <>{xaf(l.unit_price_xaf + l.addons_unit_xaf)}<small className="block">{t('sales.detail.inclAddons')}</small></> : xaf(l.unit_price_xaf)) },
            { header: t('sales.detail.qty'), align: 'right', cell: l => l.quantity },
            { header: t('sales.detail.total'), align: 'right', cell: l => xaf(l.line_total_xaf) },
          ]} />
          <div className="totals">
            <div><span>{t('sales.detail.subtotal')}</span><b>{xaf(s.total_xaf)}</b></div>
            <div className="grand"><span>{t('sales.detail.totalAmount')}</span><b>{xaf(s.total_xaf)}</b></div>
          </div>
        </Panel>
      </div>
      <StatRow>
        <StatCard tone="green" icon={<Banknote size={20} />} value={s.cash_received_xaf != null ? xaf(s.cash_received_xaf) : '—'} label={t('sales.detail.cashReceived')} />
        <StatCard tone="amber" icon={<Wallet size={20} />} value={s.change_xaf != null ? xaf(s.change_xaf) : '—'} label={t('sales.detail.changeGiven')} />
        <StatCard tone="blue" icon={<Calendar size={20} />} value={dateTime(s.created_at)} label={t('sales.detail.recorded')} />
        <StatCard tone="purple" icon={<Receipt size={20} />} value={s.lines.reduce((n, l) => n + l.quantity, 0)} label={t('sales.detail.units')} />
      </StatRow>
      <Panel title={t('sales.detail.paymentsTitle', { count: s.payments.length })} icon={<CreditCard size={19} />}>
        {s.payments.length === 0 ? <p className="muted">{t('sales.detail.noPayment')}</p> : s.payments.map(p => (
          <div key={p.id} className="grid-2">
            <Facts items={[
              [t('sales.detail.payment'), can('ADMIN') ? <Link className="link" to={`/payments/${p.id}`}>{p.reference}</Link> : p.reference],
              [t('sales.detail.method'), <MethodPill code={p.method} label={p.method_label} />], [t('sales.detail.amount'), xaf(p.amount_xaf)], [t('sales.detail.status'), <PaymentStatusPill status={p.status} />],
              [t('sales.detail.confirmed'), p.confirmed_at ? (p.confirmed_by_name ? t('sales.detail.confirmedBy', { date: dateTime(p.confirmed_at), name: p.confirmed_by_name }) : dateTime(p.confirmed_at)) : t('sales.detail.notConfirmed')],
            ]} />
            <PaymentEventsList events={p.events ?? []} />
          </div>
        ))}
      </Panel>
      {can('ADMIN') && s.commissions.length > 0 && (
        <Panel title={t('sales.detail.commissionTitle', { amount: xaf(s.commissions.reduce((n, c) => n + Number(c.commission_xaf), 0)) })} icon={<Coins size={19} />}>
          <DataTable rows={s.commissions} rowKey={c => String(c.line_no)} columns={[
            { header: t('sales.detail.product'), cell: c => c.product_name },
            { header: t('sales.detail.lineValue'), align: 'right', cell: c => xaf(c.line_value_xaf) },
            { header: t('sales.detail.rate'), cell: c => earningsLabels(t).rateLabel(c.basis, c.rate) },
            { header: t('sales.detail.commission'), align: 'right', cell: c => <TitleCell title={<b>{xaf(c.commission_xaf)}</b>} sub={c.reversed_xaf ? t('sales.detail.reversedByRefunds', { amount: xaf(c.reversed_xaf) }) : undefined} /> },
          ]} />
        </Panel>
      )}
      {s.refunds.length > 0 && (
        <Panel title={t('sales.detail.refundsTitle', { count: s.refunds.length })} icon={<RotateCcw size={19} />}>
          <DataTable rows={s.refunds} rowKey={r => r.id} onRowClick={can('ADMIN') ? r => nav(`/sales/refunds/${r.id}`) : undefined} columns={[
            { header: t('sales.detail.refund'), cell: r => <TitleCell title={r.reference} sub={dateTime(r.requested_at)} /> },
            { header: t('sales.detail.reason'), cell: r => refundLabels(t).reason(r.reason) },
            { header: t('sales.detail.amount'), align: 'right', cell: r => <b>{xaf(r.amount_xaf)}</b> },
            { header: t('sales.detail.status'), cell: r => <RefundStatusPill status={r.status} /> },
          ]} />
          <p className="muted small">{t('sales.detail.refundsNote')}</p>
        </Panel>
      )}
      {refunding && <CreateRefundModal saleId={s.id} onClose={() => setRefunding(false)} onDone={r => nav(`/sales/refunds/${r.id}`)} />}
      <p className="muted small">{t('sales.detail.priceNote')}</p>
    </>
  );
}
