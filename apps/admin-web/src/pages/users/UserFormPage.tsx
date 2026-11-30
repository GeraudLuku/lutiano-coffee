import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Camera, MapPin, Shield, User } from 'lucide-react';
import { operationsApi, staffApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ChoiceTiles, ErrorNote, Field, FormGrid, ImageField, Loading, Note, PageHeader, Panel } from '../../components/ui';
import { useSharedLabels } from '../../i18n/shared';
import { uploadPicked } from '../../utils/images';
import { SELLER_ROLE_CHANNEL } from '../../utils/labels';
import type { Role, SellerRole } from '../../types/models';
import { ROLES as ROLE_CODES } from '../../utils/codes';
import { SELLER_ROLES as SELLER_ROLE_CODES } from '../../utils/codes';

interface FormState {
  fullName: string; email: string; phone: string; role: Role; sellerRole: SellerRole; address: string; area: string; password: string; operationId: string; language: 'fr' | 'en';
}
const EMPTY: FormState = { fullName: '', email: '', phone: '', role: 'SELLER', sellerRole: 'FIXED_POS_BARISTA', address: '', area: '', password: '', operationId: '', language: 'fr' };

export function UserFormPage() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const editing = !!id;
  const existing = useLoad(() => (id ? staffApi.get(id) : Promise.resolve(null)), [id]);
  const ops = useLoad(() => operationsApi.all(), []);
  const [f, setF] = useState<FormState>(() => ({ ...EMPTY, role: (params.get('role') as Role) || EMPTY.role }));
  const [photo, setPhoto] = useState<File | null>(null);
  const { busy, error, run } = useAction();
  useEffect(() => {
    const d = existing.data;
    if (d) setF({ ...EMPTY, fullName: d.full_name, email: d.email, phone: d.phone ?? '', role: d.role,
      sellerRole: d.seller_role ?? EMPTY.sellerRole, address: d.address ?? '', area: d.area ?? '', language: d.language ?? 'fr' });
  }, [existing.data]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF(prev => ({ ...prev, [k]: v }));
  const seller = f.role === 'SELLER';
  const channel = SELLER_ROLE_CHANNEL[f.sellerRole];
  const channelName = S.operationType(channel);
  const matchingOps = (ops.data ?? []).filter(o => o.active && o.type === channel);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const saved = await run(async () => {
      const body = { fullName: f.fullName, email: f.email, phone: f.phone || null, role: f.role, sellerRole: seller ? f.sellerRole : null,
        address: f.address, area: f.area, password: f.password, language: f.language };
      const user = editing ? await staffApi.update(id!, body) : await staffApi.create(body);
      if (!editing && seller && f.operationId) await staffApi.assign(user.id, f.operationId);
      await uploadPicked(photo, file => staffApi.uploadImage(user.id, file), t('ui.what.user'));
      return user;
    }, editing ? t('users.form.updated') : t('users.form.created'));
    if (saved) nav(`/users/${saved.id}`);
  }

  if (editing && existing.loading) return <Loading />;
  const roles = ROLE_CODES.map(r => ({ value: r, label: S.role(r), description: S.roleDescription(r) }));
  const sellerRoles = SELLER_ROLE_CODES.map(r => ({ value: r, label: S.sellerRole(r), description: S.sellerRoleDescription(r) }));
  const before = existing.data;
  const mismatchWarning = editing && before?.role === 'SELLER' && seller && before.seller_role !== f.sellerRole
    && before.operations.some(o => o.type !== channel);
  const title = editing ? t('users.form.editTitle') : seller ? t('users.form.sellerTitle') : t('users.form.addTitle');
  return (
    <form onSubmit={submit}>
      <PageHeader title={title}
        subtitle={editing ? t('users.form.editSubtitle') : t('users.form.addSubtitle')}
        crumbs={[[t('users.list.crumb'), '/users'], [editing ? t('users.form.editTitle') : t('users.form.crumbAdd')]]}
        actions={<><button type="button" className="btn" onClick={() => nav(-1)}>{t('users.form.cancel')}</button><button className="btn gold" disabled={busy}>{busy ? t('users.form.saving') : editing ? t('users.form.save') : t('users.form.create')}</button></>} />
      <ErrorNote error={error || existing.error} />
      <div className="grid-form">
        <div className="stack">
          <Panel title={t('users.form.profile')} icon={<User size={19} />}>
            <FormGrid>
              <Field label={t('users.form.fullName')} required><input className="input" value={f.fullName} onChange={e => set('fullName', e.target.value)} required maxLength={150} /></Field>
              <Field label={t('users.form.phone')}><input className="input" value={f.phone} onChange={e => set('phone', e.target.value)} placeholder="+237 6XX XX XX XX" maxLength={30} /></Field>
              <Field label={t('users.form.language')} hint={t('users.form.languageHint')}>
                <select className="input" value={f.language} onChange={e => set('language', e.target.value as 'fr' | 'en')}>
                  <option value="fr">{t('users.lang.fr')}</option><option value="en">{t('users.lang.en')}</option>
                </select>
              </Field>
              <Field label={t('users.form.email')} required><input className="input" type="email" value={f.email} onChange={e => set('email', e.target.value)} required /></Field>
              {!editing && (
                <Field label={t('users.form.password')} required hint={t('users.form.passwordHint')}>
                  <input className="input" type="password" autoComplete="new-password" value={f.password} onChange={e => set('password', e.target.value)} required minLength={10} maxLength={72} />
                </Field>
              )}
            </FormGrid>
          </Panel>
          <Panel title={t('users.form.photo')} icon={<Camera size={19} />}>
            <ImageField url={existing.data?.image_url} file={photo} onChange={setPhoto} label={t('users.form.choosePhoto')} round compact />
            <small className="muted">{t('users.form.photoHint')}</small>
          </Panel>
          <Panel title={t('users.form.location')} icon={<MapPin size={19} />}>
            <FormGrid>
              <Field label={t('users.form.area')} hint={t('users.form.areaHint')}><input className="input" value={f.area} onChange={e => set('area', e.target.value)} maxLength={120} /></Field>
              <Field label={t('users.form.address')}><input className="input" value={f.address} onChange={e => set('address', e.target.value)} maxLength={255} /></Field>
            </FormGrid>
          </Panel>
        </div>
        <Panel title={t('users.form.roleAccess')} icon={<Shield size={19} />}>
          <Field label={t('users.form.accountType')} required group><ChoiceTiles name="role" value={f.role} onChange={r => set('role', r)} options={roles} /></Field>
          {seller && (
            <Field label={t('users.form.sellerRole')} required group hint={t('users.form.sellerRoleHint', { type: channelName })}>
              <ChoiceTiles name="sellerRole" value={f.sellerRole} onChange={r => setF(prev => ({ ...prev, sellerRole: r, operationId: '' }))} options={sellerRoles} />
            </Field>
          )}
          {!editing && seller && (
            <Field label={t('users.form.assignLocation')} hint={matchingOps.length ? t('users.form.assignOptional') : t('users.form.noChannelLocations', { type: channelName })}>
              <select className="input" value={f.operationId} onChange={e => set('operationId', e.target.value)}>
                <option value="">{t('users.form.notAssigned')}</option>
                {matchingOps.map(o => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
              </select>
            </Field>
          )}
          {editing && before?.role === 'SELLER' && !seller && <Note tone="warn">{t('users.form.removesAssignments')}</Note>}
          {mismatchWarning && <Note tone="warn">{t('users.form.mismatchWarning', { type: channelName })}</Note>}
        </Panel>
      </div>
    </form>
  );
}
