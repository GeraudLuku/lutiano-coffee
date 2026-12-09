import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adjustmentsApi, stockRequestsApi, transfersApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import type { ReasonText } from '../../components/ui';
import type { Adjustment, Allocation, StockRequest } from '../../types/models';

/** A reason prompt waiting for input (reject / cancel). */
export interface ReasonPrompt extends ReasonText { danger?: boolean; run: (note: string) => Promise<unknown>; success: string }

/**
 * Approval actions shared by the Approvals, Transfers and Adjustments tabs.
 * `canApprove` mirrors the server's second-approver rule so buttons can explain why they are disabled.
 */
export function useInventoryActions(secondApprover: boolean, reload: () => void) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const me = session!.user.id;
  const { busy, error, setError, run } = useAction();
  const [prompt, setPrompt] = useState<ReasonPrompt | null>(null);

  async function go(fn: () => Promise<unknown>, success: string) {
    if ((await run(fn, success)) !== undefined) reload();
  }

  return {
    busy, error, setError, prompt, closePrompt: () => setPrompt(null),
    canApprove: (creatorId: string | null | undefined) => !(secondApprover && creatorId === me),
    approveTransfer: (x: Allocation) => go(() => transfersApi.approve(x.id), t('inventory.hooks.approvedTransfer', { quantity: x.sent_quantity, product: x.product_name, location: x.operation_name })),
    dispatchTransfer: (x: Allocation) => go(() => transfersApi.dispatch(x.id), t('inventory.hooks.dispatchedTransfer', { location: x.operation_name })),
    rejectTransfer: (x: Allocation) => setPrompt({ title: t('inventory.hooks.rejectTransferTitle'), label: t('inventory.hooks.reasonReject'), confirm: t('inventory.hooks.rejectConfirm'), danger: true,
      run: n => transfersApi.reject(x.id, n), success: t('inventory.hooks.transferRejected') }),
    cancelTransfer: (x: Allocation) => setPrompt({ title: t('inventory.hooks.cancelTransferTitle'), label: t('inventory.hooks.reasonCancel'), confirm: t('inventory.hooks.cancelTransferConfirm'), danger: true,
      run: n => transfersApi.cancel(x.id, n), success: x.status === 'APPROVED' ? t('inventory.hooks.transferCancelledReturned') : t('inventory.hooks.transferCancelled') }),
    approveRequest: (r: StockRequest) => go(() => stockRequestsApi.approve(r.id), t('inventory.hooks.requestApproved', { ref: r.reference, count: r.item_count, location: r.operation_name })),
    dispatchRequest: (r: StockRequest) => go(() => stockRequestsApi.dispatch(r.id), t('inventory.hooks.requestDispatched', { ref: r.reference, location: r.operation_name })),
    rejectRequest: (r: StockRequest) => setPrompt({ title: t('inventory.hooks.rejectRequestTitle', { ref: r.reference }), label: t('inventory.hooks.reasonRejectSeller'), confirm: t('inventory.hooks.rejectConfirm'), danger: true,
      run: n => stockRequestsApi.reject(r.id, n), success: t('inventory.hooks.requestRejected', { ref: r.reference }) }),
    cancelRequest: (r: StockRequest) => setPrompt({ title: t('inventory.hooks.cancelRequestTitle', { ref: r.reference }), label: t('inventory.hooks.reasonCancel'), confirm: t('inventory.hooks.cancelRequestConfirm'), danger: true,
      run: n => stockRequestsApi.cancel(r.id, n), success: r.status === 'APPROVED' ? t('inventory.hooks.requestCancelledReturned', { ref: r.reference }) : t('inventory.hooks.requestCancelled', { ref: r.reference }) }),
    approveAdjustment: (a: Adjustment) => go(() => adjustmentsApi.approve(a.id), t('inventory.hooks.adjustmentApplied', { location: a.location_name })),
    rejectAdjustment: (a: Adjustment) => setPrompt({ title: t('inventory.hooks.rejectAdjustmentTitle'), label: t('inventory.hooks.reasonReject'), confirm: t('inventory.hooks.rejectConfirm'), danger: true,
      run: n => adjustmentsApi.reject(a.id, n), success: t('inventory.hooks.adjustmentRejected') }),
    cancelAdjustment: (a: Adjustment) => go(() => adjustmentsApi.cancel(a.id), t('inventory.hooks.adjustmentCancelled')),
    submitPrompt: async (note: string) => {
      if (!prompt) return;
      if ((await run(() => prompt.run(note), prompt.success)) !== undefined) { setPrompt(null); reload(); }
    },
  };
}

export type InventoryActions = ReturnType<typeof useInventoryActions>;
