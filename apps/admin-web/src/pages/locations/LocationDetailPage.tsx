import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Ban, Boxes, Camera, Check, Info, Layers, Pencil, Plus, Receipt, ShoppingCart, Store, Truck, UserCog, Users, Wallet } from 'lucide-react';
import { inventoryApi, operationsApi, staffApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { mediaUrl } from '../../api/client';
import { ConfirmDialog, Empty, ErrorNote, Facts, Loading, PageHeader, Panel, Pill, StatCard, StatRow, Tabs, toast } from '../../components/ui';
import { AssignSellerModal, PagedActivity, PagedSales, ProductStockTable, StatusPill, TypePill } from '../../components/domain';
import { dateTime, num, xaf } from '../../utils/format';
import { channelName } from '../../i18n/labels';
import type { OperationDetail } from '../../types/models';
import { QrCodePanel } from './QrCodePanel';
import { LocationPaymentsTab } from './LocationPaymentsTab';
import { MAX_IMAGE_BYTES } from '../../utils/images';

type Tab = 'overview' | 'stock' | 'sales' | 'payments' | 'seller' | 'activity';

export function LocationDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const nav = useNavigate();
  const { can } = useAuth();
  const { data: o, error, loading, reload } = useLoad(() => operationsApi.get(id!), [id]);
  const stock = useLoad(() => inventoryApi.locations(id), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  const [modal, setModal] = useState<'' | 'assign' | 'deactivate'>('');
  const action = useAction();
  const admin = can('ADMIN');
  const photoInput = useRef<HTMLInputElement>(null);
  async function changePhoto(file?: File) {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) { toast(t('locations.detail.photoTooBig'), 'error'); return; }
    if (await action.run(() => operationsApi.uploadImage(id!, file), t('locations.detail.photoUpdated')) !== undefined) reload();
    if (photoInput.current) photoInput.current.value = '';
  }

  async function perform(fn: () => Promise<unknown>, msg: string) {
    if (await action.run(fn, msg) !== undefined) { setModal(''); reload(); }
  }
  if (loading && !o) return <Loading />;
  if (!o) return <ErrorNote error={error} retry={reload} />;
  const held = (stock.data ?? []).filter(s => s.quantity > 0);
  const reactivate = () => perform(() => operationsApi.setActive(o.id, true), t('locations.detail.reactivated'));
  const removeSeller = (s: string) => perform(() => staffApi.unassign(s, o.id), t('locations.detail.sellerRemoved'));

  return (
    <>
      <PageHeader title={o.name} badge={<StatusPill active={o.active} />} crumbs={[[t('locations.qr.crumbSales'), '/locations'], [o.name]]}
        subtitle={[channelName(t, o.type), o.code, [o.address, o.city].filter(Boolean).join(', ')].filter(Boolean).join('  •  ')}
        actions={admin && <>
          <button className="btn" onClick={() => nav(`/locations/${id}/edit`)}><Pencil size={16} />{t('locations.detail.editLocation')}</button>
          {o.active
            ? <button className="btn danger" onClick={() => setModal('deactivate')}><Ban size={16} />{t('locations.detail.deactivate')}</button>
            : <button className="btn" onClick={reactivate}><Check size={16} />{t('locations.detail.reactivate')}</button>}
        </>} />
      <ErrorNote error={action.error} />
      <Tabs value={tab} onChange={setTab} tabs={[
        ['overview', t('locations.detail.tabOverview')], ['stock', t('locations.detail.tabStock')], ['sales', t('locations.detail.tabSales')],
        ['payments', t('locations.detail.tabPayments')], ['seller', t('locations.detail.tabSeller')], ['activity', t('locations.detail.tabActivity')],
      ]} />

      {tab === 'overview' && (
        <>
          <div className="grid-3">
            <Panel title={t('locations.detail.operationInfo')} icon={<Info size={19} />} className="span-2">
              <div className="loc-head">
                <div>
                  {o.image_url ? <img className="loc-photo" src={mediaUrl(o.image_url)} alt={`${o.name}`} /> : <div className="loc-photo"><Store size={48} aria-hidden="true" /></div>}
                  {admin && <>
                    <button type="button" className="btn sm" onClick={() => photoInput.current?.click()}><Camera size={14} />{o.image_url ? t('locations.detail.changePhoto') : t('locations.detail.addPhoto')}</button>
                    <input ref={photoInput} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={e => changePhoto(e.target.files?.[0])} />
                  </>}
                </div>
                <Facts items={[
                  [t('locations.detail.operationType'), <TypePill type={o.type} />], [t('locations.detail.code'), o.code],
                  [t('locations.detail.address'), o.address ?? '—'], [t('locations.detail.description'), o.description ?? '—'],
                  [t('locations.detail.regionCity'), [o.region, o.city].filter(Boolean).join(' / ') || '—'],
                  [t('locations.detail.accepts'), o.payment_methods.length ? o.payment_methods.join(', ').replace(/_/g, ' ') : '—'],
                  [t('locations.detail.status'), <StatusPill active={o.active} />], [t('locations.detail.created'), dateTime(o.created_at)],
                ]} />
              </div>
            </Panel>
            <Panel title={t('locations.detail.assignedSeller')} icon={<Users size={19} />}
              action={admin && <button className="btn sm" onClick={() => setModal('assign')}><Plus size={15} />{t('locations.detail.assignSeller')}</button>}>
              <SellerList op={o} admin={admin} onRemove={removeSeller} />
            </Panel>
          </div>
          <StatRow>
            <StatCard tone="green" icon={<Wallet size={20} />} value={xaf(o.stats.today_xaf)} label={t('locations.detail.todaysSales')} />
            <StatCard tone="gold" icon={<Wallet size={20} />} value={xaf(o.stats.week_xaf)} label={t('locations.detail.last7')} />
            <StatCard tone="blue" icon={<Wallet size={20} />} value={xaf(o.stats.month_xaf)} label={t('locations.detail.thisMonth')} />
            <StatCard tone="amber" icon={<Receipt size={20} />} value={num(o.stats.transactions)} label={t('locations.detail.transactionsAll')} />
          </StatRow>
          <div className="grid-2">
            <QrCodePanel op={o} />
            <Panel title={t('locations.detail.quickActions')} icon={<Boxes size={19} />}>
              <div className="quick-list">
                {admin && <button className="btn" onClick={() => nav(`/inventory?action=transfer&operationId=${o.id}`)}><Truck size={16} />{t('locations.detail.allocateStock')}</button>}
                <button className="btn" onClick={() => nav(`/sales?operation=${o.id}`)}><ShoppingCart size={16} />{t('locations.detail.viewSales')}</button>
                {admin && <button className="btn" onClick={() => setTab('seller')}><UserCog size={16} />{t('locations.detail.changeSeller')}</button>}
                {admin && (o.active
                  ? <button className="btn danger" onClick={() => setModal('deactivate')}><Ban size={16} />{t('locations.detail.deactivate')}</button>
                  : <button className="btn" onClick={reactivate}><Check size={16} />{t('locations.detail.reactivate')}</button>)}
              </div>
            </Panel>
          </div>
          <div className="grid-2">
            <Panel title={t('locations.detail.stockSummary')} icon={<Layers size={19} />} action={<button className="link" onClick={() => setTab('stock')}>{t('locations.detail.viewAll')}</button>}>
              <ProductStockTable rows={held.slice(0, 5)} />
            </Panel>
            <Panel title={t('locations.detail.recentSales')} icon={<ShoppingCart size={19} />} action={<Link className="link" to={`/sales?operation=${o.id}`}>{t('locations.detail.viewAll')}</Link>}>
              <PagedSales operationId={o.id} variant="byLocation" />
            </Panel>
          </div>
        </>
      )}
      {tab === 'stock' && <Panel title={t('locations.detail.stockAtLocation')} icon={<Layers size={19} />}><ProductStockTable rows={stock.data ?? []} /></Panel>}
      {tab === 'sales' && (
        <Panel title={t('locations.detail.recentSales')} icon={<ShoppingCart size={19} />} action={<Link className="link" to={`/sales?operation=${o.id}`}>{t('locations.detail.openInSales')}</Link>}>
          <PagedSales operationId={o.id} variant="byLocation" />
        </Panel>
      )}
      {tab === 'payments' && <LocationPaymentsTab operationId={o.id} />}
      {tab === 'seller' && (
        <Panel title={t('locations.detail.assignedSeller')} icon={<Users size={19} />} action={admin && <button className="btn sm" onClick={() => setModal('assign')}><Plus size={15} />{t('locations.detail.assignSeller')}</button>}>
          <SellerList op={o} admin={admin} onRemove={removeSeller} />
        </Panel>
      )}
      {tab === 'activity' && <Panel title={t('locations.detail.activity')} icon={<Info size={19} />}><PagedActivity entityType="operation" entityId={o.id} /></Panel>}

      {modal === 'assign' && <AssignSellerModal operationId={o.id} operationType={o.type} exclude={o.sellers.map(s => s.id)} onClose={() => setModal('')} onDone={() => { setModal(''); reload(); }} />}
      {modal === 'deactivate' && (
        <ConfirmDialog title={t('locations.detail.deactivateTitle')} confirmLabel={t('locations.detail.deactivateConfirm')} danger busy={action.busy} onClose={() => setModal('')}
          onConfirm={() => perform(() => operationsApi.setActive(o.id, false), t('locations.detail.deactivated'))}>
          <p>{t('locations.detail.deactivateBefore')} <b>{o.name}</b>{t('locations.detail.deactivateAfter')}</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function SellerList({ op, admin, onRemove }: { op: OperationDetail; admin: boolean; onRemove: (sellerId: string) => void }) {
  const { t } = useTranslation();
  if (!op.sellers.length) return <Empty title={t('locations.detail.noSeller')} text={t('locations.detail.assignHint')} />;
  return (
    <ul className="people">
      {op.sellers.map(s => (
        <li key={s.id}>
          <div>{admin ? <Link className="link" to={`/users/${s.id}`}><b>{s.full_name}</b></Link> : <b>{s.full_name}</b>}<small>{s.email}{s.phone ? ` · ${s.phone}` : ''}</small></div>
          {!s.active && <Pill tone="red">{t('locations.detail.inactiveBadge')}</Pill>}
          {admin && <button className="btn sm" onClick={() => onRemove(s.id)}>{t('locations.detail.remove')}</button>}
        </li>
      ))}
    </ul>
  );
}
