import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { payoutsApi, staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ChoiceTiles, Field, FormGrid, FormModal, Note, toast } from '../../components/ui';
import { payoutLabels } from '../../i18n/labels';
import type { MobileProvider } from '../../types/models';

/** Registers a seller's mobile money number. It stays unusable until another administrator verifies it. */
export function DestinationModal({ sellerId: preset, onClose, onDone }: { sellerId?: string; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const L = payoutLabels(t);
  const sellers = useLoad(async () => (preset ? [] : (await staffApi.all()).filter(s => s.role === 'SELLER' && s.active)), [preset]);
  const [sellerId, setSellerId] = useState(preset ?? '');
  const [provider, setProvider] = useState<MobileProvider>('MTN_MOMO');
  const [phone, setPhone] = useState('');
  const [accountName, setAccountName] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  async function submit() {
    const added = await run(() => payoutsApi.addDestination({ sellerId, provider, phone, accountName, note: note || undefined }));
    if (!added) return;
    if (added.code_sent) toast(t('payouts.destination.sentToast'));
    else toast(t('payouts.destination.notSentToast', { error: added.code_error ?? t('payouts.destination.tryAgain') }), 'error');
    onDone();
  }
  return (
    <FormModal title={t('payouts.destination.title')} submitLabel={t('payouts.destination.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      {!preset && (
        <Field label={t('payouts.record.seller')} required>
          <select className="input" value={sellerId} onChange={e => setSellerId(e.target.value)} required>
            <option value="">{t('payouts.destination.chooseSeller')}</option>
            {(sellers.data ?? []).map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </Field>
      )}
      <Field label={t('payouts.destination.provider')} required group>
        <ChoiceTiles name="provider" value={provider} onChange={setProvider} columns={1}
          options={(['MTN_MOMO', 'ORANGE_MONEY'] as MobileProvider[]).map(p => ({ value: p, label: L.method(p), description: t('payouts.destination.providerDesc', { method: L.method(p) }) }))} />
      </Field>
      <FormGrid>
        <Field label={t('payouts.destination.mobile')} required hint={t('payouts.destination.mobileEg')}>
          <input className="input" value={phone} onChange={e => setPhone(e.target.value)} required maxLength={30} inputMode="tel" />
        </Field>
        <Field label={t('payouts.destination.accountHolder')} required hint={t('payouts.destination.asRegistered')}>
          <input className="input" value={accountName} onChange={e => setAccountName(e.target.value)} required maxLength={150} />
        </Field>
      </FormGrid>
      <Field label={t('payouts.destination.note')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={255} placeholder={t('payouts.destination.optional')} /></Field>
      <Note>{t('payouts.destination.info')}</Note>
    </FormModal>
  );
}
