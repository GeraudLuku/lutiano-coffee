import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { operationsApi, staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { Field, FormModal } from '../ui';
import { useSharedLabels } from '../../i18n/shared';
import { SELLER_ROLE_CHANNEL } from '../../utils/labels';
import type { OperationType, SellerRole } from '../../types/models';

/**
 * Links a seller to a sales location. Pass `sellerId` (+ `sellerRole`) to pick a location, or `operationId`
 * (+ `operationType`) to pick a seller. Only matching channels are offered (the server enforces the same rule).
 */
export function AssignSellerModal({ sellerId, sellerRole, operationId, operationType, exclude = [], onClose, onDone }: {
  sellerId?: string; sellerRole?: SellerRole | null; operationId?: string; operationType?: OperationType;
  exclude?: string[]; onClose: () => void; onDone: () => void;
}) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const a = 'ui.assign';
  const pickLocation = !!sellerId;
  const channel = sellerRole ? SELLER_ROLE_CHANNEL[sellerRole] : undefined;
  const { data, loading } = useLoad(async (): Promise<[string, string][]> => pickLocation
    ? (await operationsApi.all()).filter(o => o.active && !exclude.includes(o.id) && (!channel || o.type === channel)).map(o => [o.id, `${o.name} (${o.code})`])
    : (await staffApi.all()).filter(s => s.role === 'SELLER' && s.active && !exclude.includes(s.id)
        && (!operationType || !s.seller_role || SELLER_ROLE_CHANNEL[s.seller_role] === operationType))
        .map(s => [s.id, `${s.full_name}${s.seller_role ? ` – ${S.sellerRole(s.seller_role)}` : ''}`]),
  [pickLocation, channel, operationType]);
  const [choice, setChoice] = useState('');
  const { busy, error, run } = useAction();

  async function save() {
    const ok = await run(() => staffApi.assign(sellerId ?? choice, operationId ?? choice), t(`${a}.saved`));
    if (ok) onDone();
  }
  const hint = pickLocation
    ? channel && t(`${a}.hintLocation`, { type: S.operationType(channel) })
    : operationType && t(`${a}.hintSeller`, { type: S.operationType(operationType) });
  return (
    <FormModal title={t(pickLocation ? `${a}.titleLocation` : `${a}.titleSeller`)} submitLabel={t(`${a}.submit`)} busy={busy || !choice} error={error} onSubmit={save} onClose={onClose}>
      <Field label={t(pickLocation ? `${a}.location` : `${a}.seller`)} required hint={hint || undefined}>
        <select className="input" value={choice} onChange={e => setChoice(e.target.value)} required>
          <option value="">{t(`${a}.choose`)}</option>
          {(data ?? []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      {!loading && data?.length === 0 && (
        <p className="muted small">{t(pickLocation ? `${a}.noneLocation` : `${a}.noneSeller`)}</p>
      )}
    </FormModal>
  );
}
