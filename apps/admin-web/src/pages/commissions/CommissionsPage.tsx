import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { PageHeader, Tabs } from '../../components/ui';
import { OverviewTab } from './OverviewTab';
import { RulesTab } from './RulesTab';
import { EarningsTab } from './EarningsTab';
import { AdjustmentsTab } from './AdjustmentsTab';
import { CampaignsTab } from './CampaignsTab';

const TABS = ['overview', 'rules', 'earnings', 'campaigns', 'adjustments'] as const;
type Tab = (typeof TABS)[number];

/** A11 Commissions & Targets. */
export function CommissionsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTabParam(TABS, 'overview');
  return (
    <>
      <PageHeader title={t('commissions.page.title')} subtitle={t('commissions.page.subtitle')} crumbs={[[t('commissions.page.crumb')]]} />
      <Tabs value={tab} onChange={setTab} tabs={TABS.map(k => [k, t(`commissions.tabs.${k}`)] as [Tab, string])} />
      {tab === 'overview' && <OverviewTab />}
      {tab === 'rules' && <RulesTab />}
      {tab === 'earnings' && <EarningsTab />}
      {tab === 'campaigns' && <CampaignsTab />}
      {tab === 'adjustments' && <AdjustmentsTab />}
    </>
  );
}
