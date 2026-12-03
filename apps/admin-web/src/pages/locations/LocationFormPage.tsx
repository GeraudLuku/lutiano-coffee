import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ImagePlus, MapPin, Settings2, Store } from 'lucide-react';
import { operationsApi, paymentsApi, staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ChoiceTiles, ErrorNote, Field, FormGrid, ImageField, Loading, Note, PageHeader, Panel } from '../../components/ui';
import { CODE_PREFIX } from '../../utils/labels';
import { channelName } from '../../i18n/labels';
import { uploadPicked } from '../../utils/images';
import type { OperationCategory, OperationInput } from '../../types/models';
import { TYPE_ICON } from './locationTypes';
import { RegionCityFields } from './RegionCityFields';
import { PositionPicker } from './LocationMaps';
import { EMPTY_HOURS, OpeningHoursField, draftToHours, hoursToDraft, type HoursDraft } from './OpeningHoursField';
import { OPERATION_CATEGORIES, OPERATION_TYPES as TYPES } from '../../utils/codes';

const EMPTY: OperationInput = { name: '', type: 'FIXED_POS', category: 'OTHER', address: '', description: '', city: '', region: '', latitude: null, longitude: null, active: true, paymentMethods: [] };

export function LocationFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const editing = !!id;
  const existing = useLoad(() => (id ? operationsApi.get(id) : Promise.resolve(null)), [id]);
  const sellers = useLoad(async () => (id ? [] : (await staffApi.all()).filter(s => s.role === 'SELLER' && s.active)), [id]);
  const methods = useLoad(() => paymentsApi.methods(), []);
  const [f, setF] = useState<OperationInput>(EMPTY);
  const [sellerId, setSellerId] = useState('');
  const [allocate, setAllocate] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [hours, setHours] = useState<HoursDraft>(EMPTY_HOURS);
  const { busy, error, run } = useAction();
  useEffect(() => {
    const d = existing.data;
    if (d) setHours(hoursToDraft(d.hours));
    if (d) setF({ name: d.name, type: d.type, category: d.category, address: d.address ?? '', description: d.description ?? '', city: d.city ?? '', region: d.region ?? '', latitude: d.latitude, longitude: d.longitude, active: d.active, paymentMethods: d.payment_methods });
  }, [existing.data]);
  // New locations start by accepting every method; the ones not usable yet are accepted automatically once enabled.
  useEffect(() => { if (!editing && methods.data && f.paymentMethods.length === 0) setF(prev => ({ ...prev, paymentMethods: methods.data!.map(m => m.code) })); }, [editing, methods.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = <K extends keyof OperationInput>(k: K, v: OperationInput[K]) => setF(prev => ({ ...prev, [k]: v }));
  const position = f.latitude != null && f.longitude != null ? { lat: f.latitude, lng: f.longitude } : null;
  const toggleMethod = (code: string, on: boolean) => set('paymentMethods', on ? [...f.paymentMethods, code] : f.paymentMethods.filter(c => c !== code));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const saved = await run(async () => {
      if (!position) throw new Error(t('locations.form.setPosition'));
      const op = editing ? await operationsApi.update(id!, f) : await operationsApi.create(f);
      if (!editing && sellerId) await staffApi.assign(sellerId, op.id);
      await operationsApi.setHours(op.id, draftToHours(hours));
      await uploadPicked(photo, file => operationsApi.uploadImage(op.id, file), t('ui.what.location'));
      return op;
    }, editing ? t('locations.form.updated') : t('locations.form.created'));
    if (saved) nav(!editing && allocate ? `/inventory?action=transfer&operationId=${saved.id}` : `/locations/${saved.id}`);
  }

  if (editing && existing.loading) return <Loading />;
  const types = TYPES.map(ty => {
    const Icon = TYPE_ICON[ty];
    return { value: ty, label: channelName(t, ty), description: t(`locations.form.typeDesc.${ty}`), icon: <Icon size={22} /> };
  });
  return (
    <form onSubmit={submit}>
      <PageHeader title={editing ? t('locations.form.editTitle') : t('locations.form.addTitle')}
        subtitle={editing ? t('locations.form.editSubtitle') : t('locations.form.addSubtitle')}
        crumbs={[[t('locations.qr.crumbSales'), '/locations'], [editing ? t('locations.form.editTitle') : t('locations.form.addTitle')]]}
        actions={<button type="button" className="btn" onClick={() => nav('/locations')}>{t('locations.form.back')}</button>} />
      <ErrorNote error={error || existing.error} />
      <div className="grid-form wide-left">
        <div className="stack">
          <Panel title={t('locations.form.locationInfo')} icon={<MapPin size={19} />}>
            <FormGrid>
              <Field label={t('locations.form.name')} required><input className="input" value={f.name} onChange={e => set('name', e.target.value)} required maxLength={150} /></Field>
              <Field label={t('locations.form.codeLabel')} hint={editing ? t('locations.form.codeHintEdit') : t('locations.form.codeHintNew')}>
                <input className="input" readOnly value={editing ? existing.data?.code ?? '' : `${CODE_PREFIX[f.type]}-###`} aria-readonly="true" />
              </Field>
            </FormGrid>
            <Field label={t('locations.form.type')} required group>
              <ChoiceTiles name="type" columns={3} value={f.type} onChange={ty => set('type', ty)} options={types} />
            </Field>
            <Field label={t('locations.form.category')} hint={t('locations.form.categoryHint')}>
              <select className="input" value={f.category} onChange={e => set('category', e.target.value as OperationCategory)}>
                {OPERATION_CATEGORIES.map(c => <option key={c} value={c}>{t(`locations.form.categories.${c}`)}</option>)}
              </select>
            </Field>
            <Field label={t('locations.form.description')} hint={`${f.description.length} / 200`}><textarea className="input" rows={3} value={f.description} onChange={e => set('description', e.target.value)} maxLength={200} placeholder={t('locations.form.descriptionPlaceholder')} /></Field>
            <Field label={t('locations.form.address')}><input className="input" value={f.address} onChange={e => set('address', e.target.value)} maxLength={255} /></Field>
            <RegionCityFields region={f.region} city={f.city} onChange={(region, city) => setF(prev => ({ ...prev, region, city }))} />
            <Field label={t('locations.form.mapPosition')} required group hint={f.type === 'MOBILE' ? t('locations.form.mapHintMobile') : undefined}>
              <PositionPicker value={position} region={f.region} city={f.city} type={f.type} onChange={p => setF(prev => ({ ...prev, latitude: p.lat, longitude: p.lng }))} />
            </Field>
          </Panel>
          <Panel title={t('locations.form.openingHours')} icon={<MapPin size={19} />}>
            <OpeningHoursField value={hours} onChange={setHours} />
          </Panel>
          <Panel title={t('locations.form.photo')} icon={<ImagePlus size={19} />}>
            <ImageField url={existing.data?.image_url} file={photo} onChange={setPhoto} label={t('locations.form.choosePhoto')} compact />
            <small className="muted">{t('locations.form.photoHint')}</small>
          </Panel>
        </div>
        <Panel title={t('locations.form.assignment')} icon={<Settings2 size={19} />}>
          {editing ? <p className="muted">{t('locations.form.manageSellers')}</p> : (
            <>
              <Field label={t('locations.form.assignUser')} hint={t('locations.form.assignHint')}>
                <select className="input" value={sellerId} onChange={e => setSellerId(e.target.value)}>
                  <option value="">{t('locations.form.notAssigned')}</option>
                  {(sellers.data ?? []).map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                </select>
              </Field>
              <label className="check-line"><input type="checkbox" checked={allocate} onChange={e => setAllocate(e.target.checked)} />{t('locations.form.allocateAfter')}</label>
              <small className="muted">{t('locations.form.allocateHint')}</small>
            </>
          )}
          <Field label={t('locations.form.salesSettings')} group hint={t('locations.form.mmHint')}>
            <div>
              {(methods.data ?? []).map(m => {
                const usable = m.available && m.enabled;
                return (
                  <label key={m.code} className="check-line">
                    <input type="checkbox" checked={f.paymentMethods.includes(m.code)} disabled={!usable} onChange={e => toggleMethod(m.code, e.target.checked)} />
                    {m.label}{!usable && <span className="muted small">{t('locations.form.notAvailable')}</span>}
                  </label>
                );
              })}
            </div>
          </Field>
          {!editing && (
            <Field label={t('locations.form.statusLabel')} group>
              <div className="radio-tiles">
                <label className={`radio-tile${f.active ? ' on' : ''}`}><input type="radio" name="status" checked={f.active} onChange={() => set('active', true)} /><span><b>{t('locations.form.activeOpt')}</b><small>{t('locations.form.activeDesc')}</small></span></label>
                <label className={`radio-tile${!f.active ? ' on' : ''}`}><input type="radio" name="status" checked={!f.active} onChange={() => set('active', false)} /><span><b>{t('locations.form.inactiveOpt')}</b><small>{t('locations.form.inactiveDesc')}</small></span></label>
              </div>
            </Field>
          )}
          <Note tone="ok" icon={<CheckCircle2 size={18} />}>
            {editing ? t('locations.form.keepQr') : t('locations.form.newQr')}
          </Note>
        </Panel>
      </div>
      <div className="form-actions">
        <button type="button" className="btn" onClick={() => nav(-1)}>{t('locations.form.cancel')}</button>
        <button className="btn gold" disabled={busy}><Store size={17} />{busy ? t('locations.form.saving') : editing ? t('locations.form.save') : t('locations.form.create')}</button>
      </div>
    </form>
  );
}
