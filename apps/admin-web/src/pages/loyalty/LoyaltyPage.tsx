import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { PageHeader, Tabs } from '../../components/ui';
import { OverviewTab } from './OverviewTab';
import { MembersTab } from './MembersTab';
import { RulesTab } from './RulesTab';
import { RewardsTab } from './RewardsTab';
import { RedemptionsTab } from './RedemptionsTab';
import { TiersTab } from './TiersTab';
import { AdjustmentsTab } from './AdjustmentsTab';
import { ActivityTab } from './ActivityTab';
import { SettingsTab } from './SettingsTab';

const TABS = ['overview', 'members', 'rules', 'rewards', 'redemptions', 'tiers', 'adjustments', 'activity', 'settings'] as const;
type Tab = (typeof TABS)[number];

/** A10 Loyalty Program (design boards 8.1–8.4). */
export function LoyaltyPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTabParam(TABS, 'overview');
  return (
    <>
      <PageHeader title={t('loyalty.page.title')} subtitle={t('loyalty.page.subtitle')} crumbs={[[t('loyalty.page.crumb')]]} />
      <Tabs value={tab} onChange={setTab} tabs={TABS.map(k => [k, t(`loyalty.tabs.${k}`)] as [Tab, string])} />
      {tab === 'overview' && <OverviewTab />}
      {tab === 'members' && <MembersTab />}
      {tab === 'rules' && <RulesTab onEditDefault={() => setTab('settings')} />}
      {tab === 'rewards' && <RewardsTab />}
      {tab === 'redemptions' && <RedemptionsTab />}
      {tab === 'tiers' && <TiersTab />}
      {tab === 'adjustments' && <AdjustmentsTab />}
      {tab === 'activity' && <ActivityTab />}
      {tab === 'settings' && <SettingsTab />}
    </>
  );
}
