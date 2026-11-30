import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { customersApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { Field, FormModal, Note, Switch } from '../../components/ui';
import type { CustomerDetail } from '../../types/models';

/** Adds or edits a loyalty member. Full customer management (self-registration, OTP verification) arrives with A05. */
export function CustomerFormModal({ customer, onClose, onDone }: { customer?: CustomerDetail; onClose: () => void; onDone: (c: CustomerDetail) => void }) {
  const { t } = useTranslation();
  const m = 'loyalty.customer';
  const [name, setName] = useState(customer?.full_name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [verified, setVerified] = useState(customer?.phone_verified ?? false);
  const [status, setStatus] = useState(customer?.status ?? 'ACTIVE');
  const { busy, error, run } = useAction();

  async function submit() {
    const body = { fullName: name, phone, phoneVerified: verified, status };
    const saved = await run(() => (customer ? customersApi.update(customer.id, body) : customersApi.create(body)), t(customer ? `${m}.updated` : `${m}.added`));
    if (saved) onDone(saved);
  }

  return (
    <FormModal title={t(customer ? `${m}.editTitle` : `${m}.addTitle`)} submitLabel={customer ? t(`${m}.save`) : t(`${m}.add`)} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t(`${m}.fullName`)} required><input className="input" value={name} onChange={e => setName(e.target.value)} required maxLength={150} autoFocus /></Field>
      <Field label={t(`${m}.phone`)} required><input className="input" value={phone} onChange={e => setPhone(e.target.value)} required maxLength={30} placeholder="+237 6XX XX XX XX" /></Field>
      <Field label={t(`${m}.verification`)} group><Switch checked={verified} onChange={setVerified} label={t(`${m}.verified`)} /></Field>
      {customer && (
        <Field label={t(`${m}.status`)}>
          <select className="input" value={status} onChange={e => setStatus(e.target.value as 'ACTIVE' | 'SUSPENDED')}>
            <option value="ACTIVE">{t(`${m}.active`)}</option><option value="SUSPENDED">{t(`${m}.suspendedOption`)}</option>
          </select>
        </Field>
      )}
      <Note>{t(`${m}.note`)}</Note>
    </FormModal>
  );
}
