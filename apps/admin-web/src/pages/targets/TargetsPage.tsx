import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { PageHeader, Tabs } from '../../components/ui';
import { TargetsTab } from '../commissions/TargetsTab';
import { BonusTab } from './BonusTab';
import { TargetsOverview } from './TargetsOverview';

const TABS = ['overview', 'targets', 'bonus'] as const;
type Tab = (typeof TABS)[number];

/** Targets & Bonuses (design 11.1 to 11.3). Commission disputes (11.4) are not part of this release. */
export function TargetsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTabParam(TABS, 'overview');
  return (
    <>
      <PageHeader title={t('targets.page.title')} subtitle={t('targets.page.subtitle')} crumbs={[[t('targets.page.crumb')]]} />
      <Tabs value={tab} onChange={setTab} tabs={TABS.map(k => [k, t(`targets.tabs.${k}`)] as [Tab, string])} />
      {tab === 'overview' && <TargetsOverview />}
      {tab === 'targets' && <TargetsTab />}
      {tab === 'bonus' && <BonusTab />}
    </>
  );
}
