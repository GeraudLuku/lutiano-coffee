import { useState } from 'react';
import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { PageHeader, Tabs } from '../../components/ui';
import { OverviewTab as LoyaltyOverview } from '../loyalty/OverviewTab';
import { OverviewReport } from './OverviewReport';
import { ReportBuilder } from './ReportBuilder';
import { defaultRange, ReportPeriod, type ReportRange } from './ReportPeriod';
import { SalesReport } from './SalesReport';

const TABS = ['overview', 'sales', 'loyalty', 'builder'] as const;
type Tab = (typeof TABS)[number];

/** Reports & Analytics (design boards 13.1 to 13.4). */
export function ReportsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTabParam(TABS, 'overview');
  const [range, setRange] = useState<ReportRange>(defaultRange);
  return (
    <>
      <PageHeader title={t('reports.page.title')} subtitle={t('reports.page.subtitle')} crumbs={[[t('reports.page.crumb')]]}
        actions={tab !== 'loyalty' && <ReportPeriod range={range} onChange={setRange} />} />
      <Tabs value={tab} onChange={setTab} tabs={TABS.map(k => [k, t(`reports.tabs.${k}`)] as [Tab, string])} />
      {tab === 'overview' && <OverviewReport range={range} />}
      {tab === 'sales' && <SalesReport range={range} />}
      {tab === 'loyalty' && <LoyaltyOverview />}
      {tab === 'builder' && <ReportBuilder range={range} />}
    </>
  );
}
