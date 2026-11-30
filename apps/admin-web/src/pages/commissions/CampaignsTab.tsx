import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { campaignsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { usePagedQuery } from '../../hooks/usePagedQuery';
import { ConfirmDialog, DataTable, ErrorNote, FilterBar, LabelPill, ListState, Note, Pager, Panel, TitleCell } from '../../components/ui';
import { useEarningsLabels } from '../../i18n/shared';
import { date, xaf } from '../../utils/format';
import { CampaignModal } from './CampaignModal';
import { CampaignStandings } from './CampaignStandings';
import type { Campaign } from '../../types/models';

const STATE_TONE: Record<string, string> = { CURRENT: 'blue', UPCOMING: 'grey', ENDED: 'navy', CANCELLED: 'grey', SETTLED: 'green' };

/** Sales campaigns with tiered bonuses: set one up, follow the standings, pay the bonuses once it is over. */
export function CampaignsTab() {
  const { t } = useTranslation();
  const E = useEarningsLabels();
  const [state, setState] = useState('');
  const { data, items, pager, error, loading, reload } = usePagedQuery((page, size) => campaignsApi.list({ state, page, size }), [state]);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<Campaign | null>(null);
  const [confirm, setConfirm] = useState<{ campaign: Campaign; kind: 'settle' | 'cancel' } | null>(null);
  const action = useAction();
  const stateMap: Record<'CURRENT' | 'UPCOMING' | 'ENDED' | 'CANCELLED' | 'SETTLED', [string, string]> = {
    CURRENT: [E.targetState('CURRENT'), STATE_TONE.CURRENT!], UPCOMING: [E.targetState('UPCOMING'), STATE_TONE.UPCOMING!],
    ENDED: [E.targetState('ENDED'), STATE_TONE.ENDED!], CANCELLED: [E.targetState('CANCELLED'), STATE_TONE.CANCELLED!],
    SETTLED: [E.targetState('SETTLED'), STATE_TONE.SETTLED!],
  };
  const statusOf = (c: Campaign) => (c.status === 'CANCELLED' ? 'CANCELLED' : c.settled ? 'SETTLED' : c.state);

  async function confirmed() {
    if (!confirm) return;
    const { campaign, kind } = confirm;
    const ok = await action.run(() => (kind === 'settle' ? campaignsApi.settle(campaign.id) : campaignsApi.cancel(campaign.id)),
      kind === 'settle' ? t('commissions.campaigns.paid') : t('commissions.campaigns.cancelled'));
    if (ok) { setConfirm(null); reload(); }
  }

  const tiers = confirm?.campaign.tiers ?? [];
  const settleDetail = tiers.length ? t('commissions.campaigns.detailTop', { amount: xaf(Math.max(...tiers.map(x => x.bonus_xaf))) }) : t('commissions.campaigns.detailNone');

  return (
    <Panel title={t('commissions.campaigns.title')} action={<button className="btn gold sm" onClick={() => setAdding(true)}><Plus size={15} />{t('commissions.campaigns.newCampaign')}</button>}>
      <FilterBar>
        <select className="input" value={state} onChange={e => setState(e.target.value)} aria-label={t('commissions.campaigns.stateAria')}>
          <option value="">{t('commissions.campaigns.allCampaigns')}</option>
          <option value="CURRENT">{t('commissions.campaigns.inProgress')}</option>
          <option value="UPCOMING">{t('commissions.campaigns.upcoming')}</option>
          <option value="ENDED">{t('commissions.campaigns.endedOrCancelled')}</option>
        </select>
      </FilterBar>
      <ErrorNote error={error} retry={reload} />
      <ListState loading={loading} data={data} items={items} empty={{ title: t('commissions.campaigns.emptyTitle'), text: t('commissions.campaigns.emptyText') }}>
        <DataTable rows={items} rowKey={c => c.id} columns={[
          { header: t('commissions.campaigns.colCampaign'), cell: c => <TitleCell title={c.name} sub={c.description ?? ''} /> },
          { header: t('commissions.campaigns.colPeriod'), cell: c => <TitleCell title={`${date(c.starts_on)} – ${date(c.ends_on)}`} sub={c.operation_name ?? t('commissions.campaigns.allSellers')} /> },
          { header: t('commissions.campaigns.colStatus'), cell: c => <LabelPill map={stateMap} value={statusOf(c)} /> },
          { header: '', cell: c => (
            <div className="row-actions">
              <button className="btn sm" onClick={() => setViewing(c)}>{t('commissions.campaigns.standings')}</button>
              {c.status === 'ACTIVE' && !c.settled && c.state === 'ENDED' && <button className="btn gold sm" onClick={() => setConfirm({ campaign: c, kind: 'settle' })}>{t('commissions.campaigns.payBonuses')}</button>}
              {c.status === 'ACTIVE' && !c.settled && c.state !== 'ENDED' && <button className="btn sm" onClick={() => setConfirm({ campaign: c, kind: 'cancel' })}>{t('commissions.campaigns.cancel')}</button>}
            </div>
          ) },
        ]} />
      </ListState>
      <Pager {...pager} />
      {adding && <CampaignModal onClose={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} />}
      {viewing && <CampaignStandings campaign={viewing} onClose={() => setViewing(null)} />}
      {confirm && (
        <ConfirmDialog title={confirm.kind === 'settle' ? t('commissions.campaigns.confirmSettleTitle') : t('commissions.campaigns.confirmCancelTitle')}
          confirmLabel={confirm.kind === 'settle' ? t('commissions.campaigns.payAction') : t('commissions.campaigns.cancelAction')}
          danger={confirm.kind === 'cancel'} busy={action.busy} onConfirm={confirmed} onClose={() => { setConfirm(null); action.setError(''); }}>
          {confirm.kind === 'settle'
            ? <p>{t('commissions.campaigns.settleBody', { name: confirm.campaign.name, detail: settleDetail })}</p>
            : <p>{t('commissions.campaigns.cancelBody', { name: confirm.campaign.name })}</p>}
          {action.error && <div className="error-note" role="alert">{action.error}</div>}
          {confirm.kind === 'settle' && <Note>{t('commissions.campaigns.refundsNote')}</Note>}
        </ConfirmDialog>
      )}
    </Panel>
  );
}
