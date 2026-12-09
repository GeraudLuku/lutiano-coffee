import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, Boxes, CreditCard, Globe2, Pencil, Store, Trophy } from 'lucide-react';
import { businessApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Facts, Field, FormGrid, Loading, Logo, Note, Panel } from '../../components/ui';
import { dateTime } from '../../utils/format';

type Section = 'business' | 'sales' | 'loyalty' | 'payments' | 'inventory' | 'regional';
const SECTIONS: [Section, typeof Building2][] = [
  ['business', Building2], ['sales', Store], ['loyalty', Trophy], ['payments', CreditCard], ['inventory', Boxes], ['regional', Globe2],
];

/** Settings → General (design 15.1): business details you can edit, and pointers to where each area is configured. */
export function GeneralTab() {
  const { t } = useTranslation();
  const g = 'settings.general';
  const [section, setSection] = useState<Section>('business');
  return (
    <div className="settings-layout">
      <Panel>
        <ul className="settings-menu">
          {SECTIONS.map(([k, Icon]) => (
            <li key={k}><button className={section === k ? 'active' : ''} onClick={() => setSection(k)}><Icon size={19} /><span><b>{t(`${g}.sections.${k}`)}</b><small>{t(`${g}.sections.${k}Sub`)}</small></span></button></li>
          ))}
        </ul>
      </Panel>
      <div>
        {section === 'business' && <BusinessInfoPanel />}
        {section === 'sales' && <Pointer title={t(`${g}.sections.sales`)} text={t(`${g}.salesText`)} to="/locations" link={t(`${g}.openLocations`)} />}
        {section === 'loyalty' && <Pointer title={t(`${g}.sections.loyalty`)} text={t(`${g}.loyaltyText`)} to="/loyalty?tab=settings" link={t(`${g}.openLoyalty`)} />}
        {section === 'payments' && <Pointer title={t(`${g}.sections.payments`)} text={t(`${g}.paymentsText`)} to="/payments/methods" link={t(`${g}.openPayments`)} />}
        {section === 'inventory' && <Pointer title={t(`${g}.sections.inventory`)} text={t(`${g}.inventoryText`)} to="/inventory?tab=reorder" link={t(`${g}.openReorder`)} />}
        {section === 'regional' && (
          <Panel title={t(`${g}.regionalTitle`)} icon={<Globe2 size={19} />}>
            <Facts items={[[t(`${g}.currency`), t(`${g}.currencyValue`)], [t(`${g}.timezone`), t(`${g}.timezoneValue`)], [t(`${g}.stored`), t(`${g}.storedValue`)],
              [t(`${g}.languages`), t(`${g}.languagesValue`)]]} />
            <Note>{t(`${g}.fixed`)}</Note>
          </Panel>
        )}
      </div>
    </div>
  );
}

function Pointer({ title, text, to, link }: { title: string; text: string; to: string; link: string }) {
  return <Panel title={title}><p>{text}</p><Link className="btn gold" to={to}>{link}</Link></Panel>;
}

function BusinessInfoPanel() {
  const { t } = useTranslation();
  const g = 'settings.general';
  const { can } = useAuth();
  const { data, error, loading, reload } = useLoad(() => businessApi.get(), []);
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ name: '', description: '', email: '', phone: '', address: '' });
  const action = useAction();
  useEffect(() => { if (data) setF({ name: data.name, description: data.description ?? '', email: data.email ?? '', phone: data.phone ?? '', address: data.address ?? '' }); }, [data]);
  if (loading && !data) return <Loading />;
  const set = (k: keyof typeof f, v: string) => setF(prev => ({ ...prev, [k]: v }));
  const save = async () => { if (await action.run(() => businessApi.update(f), t(`${g}.saved`))) { setEditing(false); reload(); } };
  return (
    <div className="grid-form wide-left">
      <Panel title={t(`${g}.businessTitle`)} icon={<Building2 size={19} />} action={can('ADMIN') && !editing && <button className="btn sm" onClick={() => setEditing(true)}><Pencil size={14} />{t(`${g}.edit`)}</button>}>
        <ErrorNote error={error || action.error} retry={reload} />
        {editing ? (
          <form onSubmit={e => { e.preventDefault(); save(); }}>
            <Field label={t(`${g}.name`)} required><input className="input" value={f.name} onChange={e => set('name', e.target.value)} required maxLength={150} /></Field>
            <Field label={t(`${g}.description`)}><input className="input" value={f.description} onChange={e => set('description', e.target.value)} maxLength={255} /></Field>
            <FormGrid>
              <Field label={t(`${g}.email`)}><input className="input" type="email" value={f.email} onChange={e => set('email', e.target.value)} /></Field>
              <Field label={t(`${g}.phone`)}><input className="input" value={f.phone} onChange={e => set('phone', e.target.value)} maxLength={30} /></Field>
            </FormGrid>
            <Field label={t(`${g}.address`)}><input className="input" value={f.address} onChange={e => set('address', e.target.value)} maxLength={255} /></Field>
            <div className="form-actions"><button type="button" className="btn" onClick={() => { setEditing(false); reload(); }}>{t(`${g}.cancel`)}</button><button className="btn gold" disabled={action.busy}>{action.busy ? t(`${g}.saving`) : t(`${g}.save`)}</button></div>
          </form>
        ) : (
          <Facts items={[[t(`${g}.name`), data?.name ?? '—'], [t(`${g}.description`), data?.description ?? '—'], [t(`${g}.email`), data?.email ?? '—'], [t(`${g}.phone`), data?.phone ?? '—'],
            [t(`${g}.address`), data?.address ?? '—'], [t(`${g}.currency`), t(`${g}.currencyFact`)], [t(`${g}.timezone`), t(`${g}.timezoneFact`)],
            [t(`${g}.lastUpdated`), data?.updated_at ? dateTime(data.updated_at) : '—']]} />
        )}
      </Panel>
      <div className="brand-card"><Logo size={72} /><b>LUTIANO</b><small>Business OS</small></div>
    </div>
  );
}
