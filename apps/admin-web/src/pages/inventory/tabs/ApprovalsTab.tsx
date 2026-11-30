import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck, Scale, Send, Truck } from 'lucide-react';
import { DataTable, Empty, Note, Panel, TitleCell } from '../../../components/ui';
import { ago, num } from '../../../utils/format';
import { inventoryLabels } from '../../../i18n/labels';
import type { Approvals } from '../../../types/models';
import { AdjustmentActions, RequestActions, TransferActions } from '../ApprovalButtons';
import { Delta } from '../InventoryBadges';
import type { InventoryActions } from '../useInventoryActions';

/** Everything waiting for a manager, oldest decisions first in each section. */
export function ApprovalsTab({ data, actions }: { data: Approvals; actions: InventoryActions }) {
  const { t } = useTranslation();
  const L = inventoryLabels(t);
  const total = data.requestsToApprove.length + data.requestsToDispatch.length + data.transfersToApprove.length + data.transfersToDispatch.length + data.adjustmentsToApprove.length + data.stocktakesToApprove.length;
  if (total === 0) return <Panel><Empty title={t('inventory.approvals.emptyTitle')} text={t('inventory.approvals.emptyText')} /></Panel>;
  return (
    <div className="stack">
      {data.secondApproverRequired && <Note>{t('inventory.approvals.selfNote')}</Note>}
      {data.requestsToApprove.length > 0 && (
        <Panel title={t('inventory.approvals.requestsToApprove', { count: data.requestsToApprove.length })} icon={<Truck size={19} />}>
          <DataTable rows={data.requestsToApprove} rowKey={r => r.id} columns={[
            { header: t('inventory.approvals.request'), cell: r => <TitleCell title={r.reference} sub={`${ago(r.created_at)} · ${r.requested_by_name ?? ''}`} /> },
            { header: t('inventory.approvals.to'), cell: r => <Link className="link" to={`/locations/${r.operation_id}`}>{r.operation_name}</Link> },
            { header: t('inventory.approvals.products'), cell: r => r.items.map(i => (
              <div key={i.id}>{t('inventory.approvals.sentLine', { quantity: num(i.sent_quantity), product: i.product_name })}
                {i.central_quantity < i.sent_quantity && <small className="warn"> {t('inventory.approvals.onlyStock', { count: Number(i.central_quantity) })}</small>}</div>
            )) },
            { header: t('inventory.approvals.units'), align: 'right', cell: r => num(r.total_quantity) },
            { header: '', align: 'right', cell: r => <RequestActions r={r} actions={actions} /> },
          ]} />
        </Panel>
      )}
      {data.requestsToDispatch.length > 0 && (
        <Panel title={t('inventory.approvals.requestsToDispatch', { count: data.requestsToDispatch.length })} icon={<Send size={19} />}>
          <DataTable rows={data.requestsToDispatch} rowKey={r => r.id} columns={[
            { header: t('inventory.approvals.approved'), cell: r => <TitleCell title={ago(r.approved_at)} sub={r.approved_by_name ?? undefined} /> },
            { header: t('inventory.approvals.request'), cell: r => <TitleCell title={r.reference} sub={r.operation_name} /> },
            { header: t('inventory.approvals.products'), cell: r => r.items.map(i => <div key={i.id}>{t('inventory.approvals.sentLine', { quantity: num(i.sent_quantity), product: i.product_name })}</div>) },
            { header: t('inventory.approvals.units'), align: 'right', cell: r => num(r.total_quantity) },
            { header: '', align: 'right', cell: r => <RequestActions r={r} actions={actions} /> },
          ]} />
        </Panel>
      )}
      {data.transfersToApprove.length > 0 && (
        <Panel title={t('inventory.approvals.transfersToApprove', { count: data.transfersToApprove.length })} icon={<Truck size={19} />}>
          <DataTable rows={data.transfersToApprove} rowKey={x => x.id} columns={[
            { header: t('inventory.approvals.requested'), cell: x => <TitleCell title={ago(x.created_at)} sub={x.created_by_name ?? undefined} /> },
            { header: t('inventory.approvals.product'), cell: x => <TitleCell title={x.product_name} sub={x.request_note ?? x.sku} /> },
            { header: t('inventory.approvals.to'), cell: x => <Link className="link" to={`/locations/${x.operation_id}`}>{x.operation_name}</Link> },
            { header: t('inventory.approvals.quantity'), align: 'right', cell: x => num(x.sent_quantity) },
            { header: t('inventory.approvals.centralStock'), align: 'right', cell: x => <span className={x.central_quantity < x.sent_quantity ? 'warn' : ''}>{num(x.central_quantity)}</span> },
            { header: '', align: 'right', cell: x => <TransferActions t={x} actions={actions} /> },
          ]} />
        </Panel>
      )}
      {data.transfersToDispatch.length > 0 && (
        <Panel title={t('inventory.approvals.transfersToDispatch', { count: data.transfersToDispatch.length })} icon={<Send size={19} />}>
          <DataTable rows={data.transfersToDispatch} rowKey={x => x.id} columns={[
            { header: t('inventory.approvals.approved'), cell: x => <TitleCell title={ago(x.approved_at)} sub={x.approved_by_name ?? undefined} /> },
            { header: t('inventory.approvals.product'), cell: x => <TitleCell title={x.product_name} sub={x.sku} /> },
            { header: t('inventory.approvals.to'), cell: x => x.operation_name },
            { header: t('inventory.approvals.quantity'), align: 'right', cell: x => num(x.sent_quantity) },
            { header: '', align: 'right', cell: x => <TransferActions t={x} actions={actions} /> },
          ]} />
        </Panel>
      )}
      {data.adjustmentsToApprove.length > 0 && (
        <Panel title={t('inventory.approvals.adjustmentsToApprove', { count: data.adjustmentsToApprove.length })} icon={<Scale size={19} />}>
          <DataTable rows={data.adjustmentsToApprove} rowKey={a => a.id} columns={[
            { header: t('inventory.approvals.requested'), cell: a => <TitleCell title={ago(a.created_at)} sub={a.requested_by_name ?? undefined} /> },
            { header: t('inventory.approvals.location'), cell: a => a.location_name },
            { header: t('inventory.approvals.product'), cell: a => <TitleCell title={a.product_name} sub={a.sku} /> },
            { header: t('inventory.approvals.change'), align: 'right', cell: a => <Delta value={a.quantity_delta} /> },
            { header: t('inventory.approvals.reason'), cell: a => <TitleCell title={L.adjustmentReason(a.reason)} sub={a.note} /> },
            { header: '', align: 'right', cell: a => <AdjustmentActions a={a} actions={actions} /> },
          ]} />
        </Panel>
      )}
      {data.stocktakesToApprove.length > 0 && (
        <Panel title={t('inventory.approvals.stocktakesToApprove', { count: data.stocktakesToApprove.length })} icon={<ClipboardCheck size={19} />}>
          <DataTable rows={data.stocktakesToApprove} rowKey={s => s.id} columns={[
            { header: t('inventory.approvals.submitted'), cell: s => <TitleCell title={ago(s.submitted_at)} sub={s.submitted_by_name ?? undefined} /> },
            { header: t('inventory.approvals.location'), cell: s => s.location_name },
            { header: t('inventory.approvals.productsCounted'), align: 'right', cell: s => num(s.line_count) },
            { header: t('inventory.approvals.differences'), align: 'right', cell: s => <span className={s.variance_count ? 'warn' : ''}>{num(s.variance_count)}</span> },
            { header: '', align: 'right', cell: s => <Link className="btn sm gold" to={`/inventory/stocktakes/${s.id}`}>{t('inventory.approvals.review')}</Link> },
          ]} />
        </Panel>
      )}
    </div>
  );
}

export const approvalCount = (a: Approvals | undefined) =>
  a ? a.requestsToApprove.length + a.requestsToDispatch.length + a.transfersToApprove.length + a.transfersToDispatch.length + a.adjustmentsToApprove.length + a.stocktakesToApprove.length : 0;
