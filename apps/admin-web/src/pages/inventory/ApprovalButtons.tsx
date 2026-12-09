import { useTranslation } from 'react-i18next';
import { Check, Send, X } from 'lucide-react';
import type { Adjustment, Allocation, StockRequest } from '../../types/models';
import type { InventoryActions } from './useInventoryActions';

/** Context-aware buttons for a transfer, by status. */
export function TransferActions({ t: transfer, actions }: { t: Allocation; actions: InventoryActions }) {
  const { t } = useTranslation();
  const can = actions.canApprove(transfer.created_by);
  if (transfer.status === 'PENDING_APPROVAL') return (
    <div className="row-actions">
      <button className="btn sm gold" disabled={!can || actions.busy} title={can ? undefined : t('inventory.actions.selfHint')} onClick={() => actions.approveTransfer(transfer)}><Check size={15} />{t('inventory.actions.approve')}</button>
      <button className="btn sm" disabled={actions.busy} onClick={() => actions.rejectTransfer(transfer)}><X size={15} />{t('inventory.actions.reject')}</button>
    </div>
  );
  if (transfer.status === 'APPROVED') return (
    <div className="row-actions">
      <button className="btn sm gold" disabled={actions.busy} onClick={() => actions.dispatchTransfer(transfer)}><Send size={15} />{t('inventory.actions.dispatch')}</button>
      <button className="btn sm" disabled={actions.busy} onClick={() => actions.cancelTransfer(transfer)}>{t('inventory.actions.cancel')}</button>
    </div>
  );
  return null;
}

/** Context-aware buttons for a stock request, by status: it is decided as a whole. */
export function RequestActions({ r, actions }: { r: StockRequest; actions: InventoryActions }) {
  const { t } = useTranslation();
  const can = actions.canApprove(r.requested_by);
  if (r.status === 'PENDING_APPROVAL') return (
    <div className="row-actions">
      <button className="btn sm gold" disabled={!can || actions.busy} title={can ? undefined : t('inventory.actions.selfHint')} onClick={() => actions.approveRequest(r)}><Check size={15} />{t('inventory.actions.approve')}</button>
      <button className="btn sm" disabled={actions.busy} onClick={() => actions.rejectRequest(r)}><X size={15} />{t('inventory.actions.reject')}</button>
    </div>
  );
  if (r.status === 'APPROVED') return (
    <div className="row-actions">
      <button className="btn sm gold" disabled={actions.busy} onClick={() => actions.dispatchRequest(r)}><Send size={15} />{t('inventory.actions.dispatch')}</button>
      <button className="btn sm" disabled={actions.busy} onClick={() => actions.cancelRequest(r)}>{t('inventory.actions.cancel')}</button>
    </div>
  );
  return null;
}

export function AdjustmentActions({ a, actions }: { a: Adjustment; actions: InventoryActions }) {
  const { t } = useTranslation();
  if (a.status !== 'PENDING_APPROVAL') return null;
  const can = actions.canApprove(a.requested_by);
  return (
    <div className="row-actions">
      <button className="btn sm gold" disabled={!can || actions.busy} title={can ? undefined : t('inventory.actions.selfHint')} onClick={() => actions.approveAdjustment(a)}><Check size={15} />{t('inventory.actions.approve')}</button>
      <button className="btn sm" disabled={actions.busy} onClick={() => actions.rejectAdjustment(a)}><X size={15} />{t('inventory.actions.reject')}</button>
      {!can && <button className="btn sm" disabled={actions.busy} onClick={() => actions.cancelAdjustment(a)}>{t('inventory.actions.withdraw')}</button>}
    </div>
  );
}
