import { useState } from 'react';
import { Bell, Check, Coffee, Copy, PackageCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ordersApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { DataTable, ErrorNote, FilterBar, LabelPill, ListState, Modal, PageHeader, Pager, Panel, ReasonModal, StatRow, StatCard, TitleCell } from '../../components/ui';
import { dateTime, xaf } from '../../utils/format';
import { toast } from '../../utils/toast';
import type { CustomerOrder, OrderStatus } from '../../types/models';

/** Labels and colours for each order status, in the current language. */
function statusLabels(t: (key: string) => string): Record<OrderStatus, [string, string]> {
  return {
    PLACED: [t('sales.orders.new'), 'blue'],
    ACCEPTED: [t('sales.orders.preparing'), 'amber'],
    READY: [t('sales.orders.ready'), 'purple'],
    COLLECTED: [t('sales.orders.completed'), 'green'],
    REJECTED: [t('sales.orders.declined'), 'red'],
    CANCELLED: [t('sales.orders.cancelled'), 'grey'],
    EXPIRED: [t('sales.orders.expired'), 'grey'],
  };
}

/** Orders customers placed in the Customer app: who ordered, where, and where each one stands. An order still in progress can be cancelled. */
export function OrdersPage() {
  const { t } = useTranslation();
  const STATUS = statusLabels(t);
  const [group, setGroup] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<CustomerOrder | null>(null);
  const action = useAction();
  const { data, items, summary, pager, error, loading, reload } = usePagedQuery((page, size) => ordersApi.list({ group, page, size }), [group]);

  return (
    <>
      <PageHeader title={t('sales.orders.title')} subtitle={t('sales.orders.subtitle')} crumbs={[[t('nav.sales')], [t('sales.orders.title')]]} />
      <StatRow>
        <StatCard tone="blue" icon={<Bell size={20} />} label={t('sales.orders.new')} value={String(summary?.placed ?? 0)} />
        <StatCard tone="amber" icon={<Coffee size={20} />} label={t('sales.orders.preparing')} value={String(summary?.accepted ?? 0)} />
        <StatCard tone="purple" icon={<PackageCheck size={20} />} label={t('sales.orders.ready')} value={String(summary?.ready ?? 0)} />
      </StatRow>
      <FilterBar>
        <select className="input" value={group} onChange={e => setGroup(e.target.value)} aria-label={t('sales.orders.status')}>
          <option value="">{t('sales.orders.allOrders')}</option>
          <option value="PENDING">{t('sales.orders.inProgress')}</option>
          <option value="COMPLETED">{t('sales.orders.completed')}</option>
          <option value="CANCELLED">{t('sales.orders.declinedCancelledExpired')}</option>
        </select>
      </FilterBar>
      <Panel title={t('sales.orders.panel')}>
        <ErrorNote error={error} retry={reload} />
        <ListState loading={loading} data={data} items={items} empty={{ title: t('sales.orders.emptyTitle'), text: t('sales.orders.emptyText') }}>
          <DataTable rows={items} rowKey={o => o.id} columns={[
            { header: t('sales.orders.order'), cell: o => <TitleCell title={o.reference} sub={dateTime(o.placed_at)} /> },
            { header: t('sales.orders.customer'), cell: o => o.customer_name },
            { header: t('sales.orders.location'), cell: o => o.operation_name },
            { header: t('sales.orders.total'), cell: o => xaf(o.total_xaf) },
            { header: t('sales.orders.status'), cell: o => <LabelPill map={STATUS} value={o.status} /> },
            { header: '', cell: o => (
              <div className="row-actions">
                <button className="btn sm" onClick={() => setViewing(o.id)}>{t('sales.orders.view')}</button>
                {o.sale_id && <Link className="btn sm" to={`/sales/${o.sale_id}`}>{t('sales.orders.sale')}</Link>}
                {o.status_group === 'PENDING' && <button className="btn sm" onClick={() => setCancelling(o)}>{t('sales.orders.cancel')}</button>}
              </div>
            ) },
          ]} />
        </ListState>
        <Pager {...pager} />
      </Panel>
      {viewing && <OrderModal id={viewing} onClose={() => setViewing(null)} />}
      {cancelling && (
        <ReasonModal prompt={{ title: t('sales.orders.cancelTitle', { reference: cancelling.reference }), label: t('sales.orders.cancelReason'), confirm: t('sales.orders.cancelConfirm') }} busy={action.busy} error={action.error}
          onClose={() => { setCancelling(null); action.setError(''); }}
          onSubmit={async reason => { if (await action.run(() => ordersApi.cancel(cancelling.id, reason), t('sales.orders.cancelledToast'))) { setCancelling(null); reload(); } }} />
      )}
    </>
  );
}

/** The pickup code as a button: a click copies it to the clipboard, and the button shows the code is copied. */
function PickupCode({ code }: { code: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast(t('sales.orders.pickupCodeCopied'));
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast(t('sales.orders.pickupCodeCopyFailed'), 'error');
    }
  }
  return (
    <button type="button" className="pickup-code" onClick={copy} aria-label={t('sales.orders.copyPickupCode')} title={t('sales.orders.copyPickupCode')}>
      <span className="pickup-digits">{code}</span>
      <span className="pickup-copy">{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? t('sales.orders.copied') : t('sales.orders.copy')}</span>
    </button>
  );
}

function OrderModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const STATUS = statusLabels(t);
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState('');
  useState(() => { ordersApi.get(id).then(setOrder).catch(e => setError(String(e?.message ?? e))); });
  return (
    <Modal title={order ? order.reference : t('sales.orders.modalTitle')} onClose={onClose}>
      <ErrorNote error={error} />
      {order && (
        <div className="stack">
          <p><LabelPill map={STATUS} value={order.status} /> {order.customer_name} · {order.customer_phone} · {order.operation_name}</p>
          {order.note && <p><b>{t('sales.orders.note')}</b> {order.note}</p>}
          {order.reason && <p><b>{t('sales.orders.reason')}</b> {order.reason}</p>}
          {order.pickup_code && <div className="pickup-row"><b>{t('sales.orders.pickupCode')}</b> <PickupCode code={order.pickup_code} /></div>}
          {order.pickup_override_reason && <p><b>{t('sales.orders.overrideReason')}</b> {order.pickup_override_reason}</p>}
          {order.accept_by && <p>{t('sales.orders.acceptBy', { time: dateTime(order.accept_by) })}</p>}
          <DataTable rows={order.lines ?? []} rowKey={l => String(l.line_no)} columns={[
            { header: t('sales.orders.item'), cell: l => <TitleCell title={`${l.quantity}× ${l.product_name}`} sub={l.addons.map(a => a.addon_name).join(', ')} /> },
            { header: t('sales.orders.amount'), cell: l => xaf((l.unit_price_xaf + l.addons_unit_xaf) * l.quantity) },
          ]} />
          <b>{t('sales.orders.totalAmount', { amount: xaf(order.total_xaf) })}</b>
          <DataTable rows={order.timeline ?? []} rowKey={step => step.status + step.at} columns={[
            { header: t('sales.orders.step'), cell: step => <LabelPill map={STATUS} value={step.status} /> },
            { header: t('sales.orders.when'), cell: step => dateTime(step.at) },
          ]} />
        </div>
      )}
    </Modal>
  );
}
