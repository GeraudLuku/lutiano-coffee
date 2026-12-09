import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity, Ban, Check, LogOut, Mail, MapPin, Pencil, Phone, RefreshCw, Shield, ShoppingCart, User, ShieldCheck } from 'lucide-react';
import { staffApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { Avatar, ConfirmDialog, ErrorNote, Facts, Loading, Note, PageHeader, Panel, Tabs } from '../../components/ui';
import { AssignSellerModal, EligibilityPill, PagedActivity, PagedSales, RolePill, StatusPill } from '../../components/domain';
import { useSharedLabels } from '../../i18n/shared';
import { dateTime } from '../../utils/format';
import type { StaffDetail } from '../../types/models';
import { ResetAccessModal } from './ResetAccessModal';
import { DeactivateModal } from './DeactivateModal';
import { SellerPerformance } from './seller/SellerOverview';
import { SellerLocationsTab } from './seller/SellerLocationsTab';
import { SellerDocumentsTab } from './seller/SellerDocumentsTab';
import { SellerEarningsTab } from './seller/SellerEarningsTab';
import { PermissionList } from './PermissionList';

type Tab = 'overview' | 'sales' | 'locations' | 'documents' | 'earnings' | 'permissions' | 'activity';

/** User Details (design: User Details and Actions). Sellers get performance, locations & stock, documents and earnings tabs. */
export function UserDetailPage() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const { id } = useParams();
  const nav = useNavigate();
  const { session } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data: u, error, loading, reload } = useLoad(() => staffApi.get(id!), [id]);
  const [modal, setModal] = useState<'' | 'reset' | 'deactivate' | 'assign' | 'signout' | 'mfa'>('');
  const action = useAction();

  async function perform(fn: () => Promise<unknown>, msg: string) {
    if (await action.run(fn, msg) !== undefined) { setModal(''); reload(); }
  }

  if (loading && !u) return <Loading />;
  if (!u) return <ErrorNote error={error} retry={reload} />;
  const self = session!.user.id === u.id, seller = u.role === 'SELLER';
  const tabs: [Tab, string][] = seller
    ? [['overview', t('users.detail.tabOverview')], ['sales', t('users.detail.tabSales')], ['locations', t('users.detail.tabLocations')],
      ['documents', t('users.detail.tabDocuments', { count: u.documents?.length ?? 0 })], ['earnings', t('users.detail.tabEarnings')],
      ['permissions', t('users.detail.tabPermissions')], ['activity', t('users.detail.tabActivity')]]
    : [['overview', t('users.detail.tabOverview')], ['permissions', t('users.detail.tabPermissions')], ['activity', t('users.detail.tabActivity')]];
  const tab = tabs.some(x => x[0] === params.get('tab')) ? (params.get('tab') as Tab) : 'overview';
  const setTab = (x: Tab) => setParams({ tab: x }, { replace: true });
  const deactivatedNote = u.active ? null : `${t('users.detail.deactivatedAt', { date: u.deactivated_at ? dateTime(u.deactivated_at) : '' })}${u.deactivated_by_name ? t('users.detail.deactivatedBy', { name: u.deactivated_by_name }) : ''}${u.deactivation_reason ? t('users.detail.deactivatedReason', { reason: u.deactivation_reason }) : '.'}`;

  return (
    <>
      <PageHeader title={t('users.detail.title')} crumbs={[[t('users.list.crumb'), '/users'], ...(seller ? [[t('users.detail.crumbSellers'), '/users/sellers'] as [string, string]] : []), [t('users.detail.crumbDetails')]]}
        actions={<>
          <button className="btn" onClick={() => nav(`/users/${id}/edit`)}><Pencil size={16} />{t('users.detail.editUser')}</button>
          <button className="btn" onClick={() => setModal('reset')}><RefreshCw size={16} />{t('users.detail.resetAccess')}</button>
          {!self && u.role === 'ADMIN' && <button className="btn" onClick={() => setModal('mfa')}><ShieldCheck size={16} />{t('users.detail.reset2fa')}</button>}
          {!self && u.active && <button className="btn" onClick={() => setModal('signout')}><LogOut size={16} />{t('users.detail.signOutEverywhere')}</button>}
          {!self && (u.active
            ? <button className="btn danger" onClick={() => setModal('deactivate')}><Ban size={16} />{t('users.detail.deactivate')}</button>
            : <button className="btn" onClick={() => perform(() => staffApi.activate(u.id), t('users.detail.reactivated'))}><Check size={16} />{t('users.detail.reactivate')}</button>)}
        </>} />
      <ErrorNote error={action.error} />
      {deactivatedNote && <Note tone="warn">{deactivatedNote}</Note>}
      <ProfileCard user={u} />
      <Tabs value={tab} onChange={setTab} tabs={tabs} />

      {tab === 'overview' && (
        <div className="grid-3">
          {seller && <SellerPerformance user={u} onOpenDocuments={() => setTab('documents')} />}
          <Panel title={t('users.detail.profile')} icon={<User size={19} />}>
            <Facts items={[
              [t('users.detail.fullName'), u.full_name], [t('users.detail.phoneNumber'), u.phone ?? '—'], [t('users.detail.emailAddress'), u.email],
              [t('users.detail.role'), <RolePill role={u.role} sellerRole={u.seller_role} />], [t('users.detail.area'), u.area ?? '—'], [t('users.detail.address'), u.address ?? '—'],
              [t('users.detail.status'), <StatusPill active={u.active} />], [t('users.detail.created'), dateTime(u.created_at)],
              [t('users.detail.lastLogin'), u.last_login_at ? dateTime(u.last_login_at) : t('users.detail.never')],
            ]} />
          </Panel>
          <Panel title={t('users.detail.permissions')} icon={<Shield size={19} />}>
            <PermissionList role={u.role} />
            <p className="muted small">{t('users.permissions.note')}</p>
          </Panel>
          <Panel title={t('users.detail.recentActivity')} icon={<Activity size={19} />}><PagedActivity actorId={u.id} showModule /></Panel>
        </div>
      )}
      {tab === 'sales' && (
        <Panel title={t('users.detail.recentSales')} icon={<ShoppingCart size={19} />} action={<Link className="link" to={`/sales?seller=${u.id}`}>{t('users.detail.allSales')}</Link>}>
          <PagedSales sellerId={u.id} variant="bySeller" />
        </Panel>
      )}
      {tab === 'locations' && seller && (
        <SellerLocationsTab user={u} busy={action.busy} onAssign={() => setModal('assign')}
          onRemove={opId => perform(() => staffApi.unassign(u.id, opId), t('users.detail.locationRemoved'))} />
      )}
      {tab === 'documents' && seller && <SellerDocumentsTab user={u} onChanged={reload} />}
      {tab === 'earnings' && seller && <SellerEarningsTab user={u} />}
      {tab === 'permissions' && (
        <Panel title={t('users.permissions.panelTitle', { role: S.role(u.role) })} icon={<ShieldCheck size={19} />}>
          <PermissionList role={u.role} />
          <p className="muted small">{t('users.permissions.rolesFixed')}</p>
        </Panel>
      )}
      {tab === 'activity' && <Panel title={t('users.detail.activityLog')} icon={<Activity size={19} />}><PagedActivity actorId={u.id} showModule /></Panel>}

      {modal === 'reset' && <ResetAccessModal userId={u.id} name={u.full_name} onClose={() => setModal('')} />}
      {modal === 'deactivate' && <DeactivateModal userId={u.id} name={u.full_name} seller={seller} onClose={() => setModal('')} onDone={() => { setModal(''); reload(); }} />}
      {modal === 'signout' && (
        <ConfirmDialog title={t('users.detail.signOutTitle')} confirmLabel={t('users.detail.signOutConfirm')} busy={action.busy} onClose={() => setModal('')}
          onConfirm={() => perform(() => staffApi.revokeSessions(u.id), t('users.detail.signedOut', { name: u.full_name }))}>
          <p>{t('users.detail.signOutBody', { name: u.full_name })}</p>
        </ConfirmDialog>
      )}
      {modal === 'mfa' && (
        <ConfirmDialog title={t('users.detail.mfaTitle')} confirmLabel={t('users.detail.mfaConfirm')} busy={action.busy} onClose={() => setModal('')}
          onConfirm={() => perform(() => staffApi.resetMfa(u.id), t('users.detail.mfaDone', { name: u.full_name }))}>
          <p>{t('users.detail.mfaBody', { name: u.full_name })}</p>
        </ConfirmDialog>
      )}
      {modal === 'assign' && <AssignSellerModal sellerId={u.id} sellerRole={u.seller_role} exclude={u.operations.map(o => o.id)} onClose={() => setModal('')} onDone={() => { setModal(''); reload(); }} />}
    </>
  );
}

function ProfileCard({ user: u }: { user: StaffDetail }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  return (
    <section className="panel profile">
      <Avatar name={u.full_name} url={u.image_url} size={104} />
      <div className="profile-main">
        <h2>{u.full_name}</h2><p>{u.role === 'SELLER' && u.seller_role ? S.sellerRole(u.seller_role) : S.role(u.role)}</p>
        <span><Phone size={15} aria-hidden="true" />{u.phone ?? t('users.detail.noPhone')}</span>
        <span><Mail size={15} aria-hidden="true" />{u.email}</span>
        {u.area && <span><MapPin size={15} aria-hidden="true" />{u.area}</span>}
      </div>
      <Facts items={[
        [t('users.detail.role'), <RolePill role={u.role} sellerRole={u.seller_role} />],
        [t('users.detail.assignedLocations'), u.role !== 'SELLER' ? '—' : u.operations.length
          ? <div className="link-list">{u.operations.map(o => <Link key={o.id} className="link" to={`/locations/${o.id}`}>{o.code} – {o.name}</Link>)}</div>
          : t('users.detail.none')],
        ...(u.role === 'SELLER' ? [[t('users.detail.eligibility'), <EligibilityPill eligibility={u.eligibility} />] as [string, JSX.Element]] : []),
        [t('users.detail.accountStatus'), <StatusPill active={u.active} />],
        ...(u.role === 'ADMIN' ? [[t('users.detail.twoStep'), u.mfa_enrolled_at ? t('users.detail.twoStepOn', { date: dateTime(u.mfa_enrolled_at) }) : t('users.detail.twoStepPending')] as [string, string]] : []),
        [t('users.detail.messageLanguage'), u.language === 'en' ? t('users.lang.en') : t('users.lang.fr')],
        [t('users.detail.created'), dateTime(u.created_at)],
        [t('users.detail.lastLogin'), u.last_login_at ? dateTime(u.last_login_at) : t('users.detail.never')],
      ]} />
    </section>
  );
}
