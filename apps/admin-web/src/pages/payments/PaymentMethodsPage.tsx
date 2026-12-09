import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { paymentsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Field, Loading, Note, PageHeader, Panel, Pill, Switch } from '../../components/ui';
import { dateTime } from '../../utils/format';
import type { PaymentMethod } from '../../types/models';
import { MethodIcon } from './PaymentBadges';

/** A07 payment methods. Only Cash has an integration today; Mobile Money is listed but greyed out until its provider is connected. */
export function PaymentMethodsPage() {
  const { t } = useTranslation();
  const m = 'payments.methods';
  const { data, error, loading, reload } = useLoad(() => paymentsApi.methods(), []);
  if (loading && !data) return <Loading />;
  return (
    <>
      <PageHeader title={t(`${m}.title`)} subtitle={t(`${m}.subtitle`)} crumbs={[[t('payments.list.crumb'), '/payments'], [t(`${m}.crumb`)]]} />
      <ErrorNote error={error} retry={reload} />
      <Note>{t(`${m}.note`)}</Note>
      <Panel>
        <div className="method-list">{(data ?? []).map(x => <MethodCard key={x.code} method={x} onSaved={reload} />)}</div>
      </Panel>
    </>
  );
}

function MethodCard({ method: x, onSaved }: { method: PaymentMethod; onSaved: () => void }) {
  const { t } = useTranslation();
  const m = 'payments.methods';
  const [label, setLabel] = useState(x.label);
  const [merchant, setMerchant] = useState(x.merchant_account ?? '');
  useEffect(() => { setLabel(x.label); setMerchant(x.merchant_account ?? ''); }, [x]);
  const { busy, error, run } = useAction();
  const dirty = label.trim() !== x.label || merchant.trim() !== (x.merchant_account ?? '');
  const save = async (enabled = x.enabled) => {
    if (await run(() => paymentsApi.updateMethod(x.code, { label: label.trim(), merchantAccount: merchant.trim() || null, enabled }), t(`${m}.saved`)) !== undefined) onSaved();
  };
  const locked = !x.available;
  const toggleLocked = locked || x.code === 'CASH';
  return (
    <article className={`method-card ${locked ? 'unavailable' : ''}`} aria-disabled={locked || undefined}>
      <div className={`stat-icon ${x.code === 'CASH' ? 'green' : 'amber'}`}><MethodIcon code={x.code} size={20} /></div>
      <div>
        <h3>{x.label}
          {locked ? <Pill><Lock size={11} aria-hidden="true" />{t(`${m}.notAvailable`)}</Pill> : x.enabled ? <Pill tone="green">{t(`${m}.enabled`)}</Pill> : <Pill>{t(`${m}.disabled`)}</Pill>}
        </h3>
        <p className="muted small">{[x.provider, x.note].filter(Boolean).join(' · ')}</p>
        {x.updated_at && <p className="muted small">{t(`${m}.lastChanged`, { date: dateTime(x.updated_at) })}</p>}
      </div>
      <Switch checked={x.enabled} disabled={toggleLocked || busy} onChange={v => save(v)}
        label={locked ? t(`${m}.unavailable`) : x.code === 'CASH' ? t(`${m}.alwaysOn`) : x.enabled ? t(`${m}.on`) : t(`${m}.off`)} />
      <div className="method-edit">
        <Field label={t(`${m}.labelField`)}>
          <input className="input" value={label} disabled={locked} onChange={e => setLabel(e.target.value)} maxLength={60} />
        </Field>
        {x.requires_reference && (
          <Field label={t(`${m}.merchantField`)} hint={locked ? t(`${m}.merchantHint`) : undefined}>
            <input className="input" value={merchant} disabled={locked} onChange={e => setMerchant(e.target.value)} maxLength={60} placeholder={t(`${m}.merchantPlaceholder`)} />
          </Field>
        )}
        {!locked && <div><button className="btn" disabled={!dirty || busy || !label.trim()} onClick={() => save()}>{busy ? t(`${m}.saving`) : t(`${m}.save`)}</button></div>}
      </div>
      {error && <div className="method-edit"><ErrorNote error={error} /></div>}
    </article>
  );
}
