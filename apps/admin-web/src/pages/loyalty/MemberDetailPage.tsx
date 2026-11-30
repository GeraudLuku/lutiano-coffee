import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlarmClock, Gift, History, Layers, Pencil, QrCode, RefreshCw, SlidersHorizontal, Star, User, Wallet } from 'lucide-react';
import { customersApi, loyaltyApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { useObjectUrl } from '../../hooks/useObjectUrl';
import { ConfirmDialog, DataTable, ErrorNote, Facts, LabelPill, Loading, Note, PageHeader, Pager, Panel, ReasonModal, StatCard, StatRow, Tabs } from '../../components/ui';
import { date, dateTime, num, xaf } from '../../utils/format';
import { useLoyaltyLabels } from '../../i18n/shared';
import { CustomerFormModal } from './CustomerFormModal';
import { RedeemModal } from './RedeemModal';
import { AdjustModal } from './AdjustModal';
import { LedgerTable } from './LedgerTable';
import { RedemptionsTable } from './RedemptionsTable';
import { TierBadge } from './TierBadge';
import { safeImageSrc } from '../../utils/images';

type Tab = 'ledger' | 'batches' | 'redemptions';

/** A member's balance, tier, point batches (with expiry), ledger and redemptions (A05/A10). */
export function MemberDetailPage() {
  const { t } = useTranslation();
  const L = useLoyaltyLabels();
  const m = 'loyalty.member';
  const { id } = useParams();
  const { data: c, error, loading, reload: reloadMember } = useLoad(() => customersApi.get(id!), [id]);
  const ledger = usePagedQuery((page, size) => customersApi.ledger(id!, { page, size }), [id]);
  const batches = usePagedQuery((page, size) => customersApi.batches(id!, { page, size }), [id]);
  const redemptions = usePagedQuery((page, size) => customersApi.redemptions(id!, { page, size }), [id]);
  const reload = () => { reloadMember(); ledger.reload(); batches.reload(); redemptions.reload(); };
  const qr = useLoad(() => customersApi.qr(id!), [id, c?.loyalty_token]);
  const qrUrl = useObjectUrl(qr.data ?? null);
  const [tab, setTab] = useState<Tab>('ledger');
  const [modal, setModal] = useState<'' | 'edit' | 'redeem' | 'adjust' | 'reissue'>('');
  const [reversing, setReversing] = useState<string | null>(null);
  const action = useAction();

  if (loading && !c) return <Loading />;
  if (!c) return <ErrorNote error={error} retry={reloadMember} />;
  const done = () => { setModal(''); reload(); };
  const now = Date.now();
  const statusMap: Record<'ACTIVE' | 'SUSPENDED', [string, string]> = { ACTIVE: [t('loyalty.members.active'), 'green'], SUSPENDED: [t('loyalty.members.suspended'), 'red'] };
  const verifiedMap = { Y: [t(`${m}.verified`), 'green'], N: [t(`${m}.notVerified`), 'amber'] } as Record<'Y' | 'N', [string, string]>;
  const batchStatus = (expired: boolean, remaining: number) => (expired ? { key: 'X', label: t(`${m}.expired`), tone: 'grey' }
    : remaining === 0 ? { key: 'U', label: t(`${m}.used`), tone: 'blue' } : { key: 'A', label: t(`${m}.available2`), tone: 'green' });

  return (
    <>
      <PageHeader title={c.full_name} badge={<TierBadge name={c.tier_name} color={c.tier_color} />} subtitle={t(`${m}.subtitle`, { code: c.code, date: date(c.created_at) })}
        crumbs={[[t('loyalty.page.crumb'), '/loyalty'], [t('loyalty.tabs.members'), '/loyalty?tab=members'], [c.full_name]]}
        actions={<>
          <button className="btn" onClick={() => setModal('edit')}><Pencil size={16} />{t(`${m}.edit`)}</button>
          <button className="btn" onClick={() => setModal('adjust')}><SlidersHorizontal size={16} />{t(`${m}.adjust`)}</button>
          <button className="btn gold" onClick={() => setModal('redeem')} disabled={c.status !== 'ACTIVE'}><Gift size={16} />{t(`${m}.redeem`)}</button>
        </>} />
      {c.status !== 'ACTIVE' && <Note tone="warn">{t(`${m}.suspended`)}</Note>}
      {c.expiring_soon > 0 && <Note tone="warn" icon={<AlarmClock size={16} />}>{t(`${m}.expiring`, { points: L.pts(c.expiring_soon), days: c.expiry_notice_days })}</Note>}
      <StatRow>
        <StatCard tone="purple" icon={<Star size={20} />} value={L.pts(c.points_balance)} label={t(`${m}.available`)} />
        <StatCard tone="amber" icon={<AlarmClock size={20} />} value={L.pts(c.expiring_soon)} label={t(`${m}.expiringIn`, { days: c.expiry_notice_days })} />
        <StatCard tone="green" icon={<Wallet size={20} />} value={xaf(c.lifetime_spend_xaf)} label={t(`${m}.lifetime`, { count: Number(c.purchases) })} />
        <StatCard tone="blue" icon={<Gift size={20} />} value={num(c.rewards_redeemed)} label={t(`${m}.redeemedRewards`)} />
      </StatRow>
      <div className="grid-2">
        <Panel title={t(`${m}.info`)} icon={<User size={19} />}>
          <Facts items={[
            [t(`${m}.fullName`), c.full_name],
            [t(`${m}.phone`), <>{c.phone} {c.phone_verified ? <LabelPill map={{ Y: verifiedMap.Y }} value="Y" /> : <LabelPill map={{ N: verifiedMap.N }} value="N" />}</>],
            [t(`${m}.code`), c.code], [t(`${m}.tier`), <TierBadge name={c.tier_name} color={c.tier_color} />],
            [t(`${m}.status`), <LabelPill map={statusMap} value={c.status as 'ACTIVE' | 'SUSPENDED'} />],
            [t(`${m}.lastPurchase`), c.last_purchase_at ? dateTime(c.last_purchase_at) : t(`${m}.noneYet`)],
          ]} />
        </Panel>
        <Panel title={t(`${m}.qrTitle`)} icon={<QrCode size={19} />} action={<button className="btn sm" onClick={() => setModal('reissue')}><RefreshCw size={14} />{t(`${m}.reissue`)}</button>}>
          <div className="member-qr">
            {safeImageSrc(qrUrl) ? <img src={safeImageSrc(qrUrl)} alt={t(`${m}.qrAlt`, { name: c.full_name })} width={180} height={180} /> : <Loading />}
            <p className="muted small">{t(`${m}.qrNote`)}</p>
          </div>
        </Panel>
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[['ledger', t(`${m}.tabLedger`, { count: Number(ledger.pager.total) })], ['batches', t(`${m}.tabBatches`, { count: Number(batches.pager.total) })],
        ['redemptions', t(`${m}.tabRedemptions`, { count: Number(redemptions.pager.total) })]]} />
      <Panel>
        {tab === 'ledger' && <>
          <ErrorNote error={ledger.error} retry={ledger.reload} />
          {ledger.items.length ? <LedgerTable rows={ledger.items} /> : !ledger.loading && <p className="muted">{t(`${m}.noActivity`)}</p>}
          <Pager {...ledger.pager} />
        </>}
        {tab === 'batches' && <>
          <ErrorNote error={batches.error} retry={batches.reload} />
          {batches.items.length ? (
            <DataTable rows={batches.items} rowKey={b => b.id} columns={[
              { header: t(`${m}.colEarned`), cell: b => dateTime(b.earned_at) },
              { header: t(`${m}.colSource`), cell: b => (b.source_type === 'SALE' ? t(`${m}.sourceSale`) : b.source_type === 'ADJUSTMENT' ? t(`${m}.sourceAdjustment`) : b.source_type) },
              { header: t('loyalty.table.colPoints'), align: 'right', cell: b => L.pts(b.points) },
              { header: t(`${m}.colRemaining`), align: 'right', cell: b => <b>{L.pts(b.remaining)}</b> },
              { header: t(`${m}.colExpires`), cell: b => date(b.expires_at) },
              { header: t(`${m}.colBatchStatus`), cell: b => {
                const s = batchStatus(new Date(b.expires_at).getTime() <= now, b.remaining);
                return <LabelPill map={{ [s.key]: [s.label, s.tone] }} value={s.key} />;
              } },
            ]} />
          ) : !batches.loading && <p className="muted">{t(`${m}.noBatches`)}</p>}
          <Pager {...batches.pager} />
        </>}
        {tab === 'redemptions' && <>
          <ErrorNote error={redemptions.error} retry={redemptions.reload} />
          {redemptions.items.length ? <RedemptionsTable rows={redemptions.items} onReverse={setReversing} /> : !redemptions.loading && <p className="muted">{t(`${m}.noRedemptions`)}</p>}
          <Pager {...redemptions.pager} />
        </>}
        <p className="muted small"><Layers size={13} aria-hidden="true" /> {t(`${m}.footFifo`)} <History size={13} aria-hidden="true" /> {t(`${m}.footLedger`)}</p>
      </Panel>

      {modal === 'edit' && <CustomerFormModal customer={c} onClose={() => setModal('')} onDone={done} />}
      {modal === 'redeem' && <RedeemModal customer={c} onClose={() => setModal('')} onDone={done} />}
      {modal === 'adjust' && <AdjustModal customerId={c.id} onClose={() => setModal('')} onDone={done} />}
      {modal === 'reissue' && (
        <ConfirmDialog title={t(`${m}.reissueTitle`)} confirmLabel={t(`${m}.reissueConfirm`)} busy={action.busy} onClose={() => setModal('')}
          onConfirm={async () => { if (await action.run(() => customersApi.reissueQr(c.id), t(`${m}.reissued`))) done(); }}>
          <p>{t(`${m}.reissueBody`)}</p>
        </ConfirmDialog>
      )}
      {reversing && (
        <ReasonModal prompt={{ title: t('loyalty.redemptions.reverseTitle'), label: t(`${m}.reverseReasonLabel`), confirm: t(`${m}.reverseReasonConfirm`) }} busy={action.busy} error={action.error}
          onClose={() => { setReversing(null); action.setError(''); }}
          onSubmit={async reason => { if (await action.run(() => loyaltyApi.reverseRedemption(reversing, reason), t(`${m}.reversedPoints`))) { setReversing(null); reload(); } }} />
      )}
    </>
  );
}
