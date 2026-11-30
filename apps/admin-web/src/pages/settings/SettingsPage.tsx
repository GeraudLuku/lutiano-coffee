import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader, Tabs } from '../../components/ui';
import { GeneralTab } from './GeneralTab';
import { RolesTab } from './RolesTab';
import { AuditTab } from './AuditTab';
import { AccountTab } from './AccountTab';
import { BusinessRulesTab, IntegrationsTab, NotificationsPointer, SecurityTab } from './RulesIntegrationsTabs';

type Tab = 'general' | 'rules' | 'integrations' | 'security' | 'notifications' | 'roles' | 'audit' | 'account';

export function SettingsPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const admin = can('ADMIN');
  const adminTabs: Tab[] = ['rules', 'integrations', 'security', 'notifications'];
  const tabs: Tab[] = ['general', ...(admin ? adminTabs : []), 'roles', 'audit', 'account'];
  const [tab, setTab] = useTabParam(tabs, 'general', { replace: false });
  return (
    <>
      <PageHeader title={t('settings.page.title')} subtitle={t('settings.page.subtitle')} crumbs={[[t('settings.page.crumb')]]} />
      <Tabs value={tab} onChange={setTab} tabs={tabs.map(k => [k, t(`settings.tabs.${k}`)] as [Tab, string])} />
      {tab === 'general' && <GeneralTab />}
      {tab === 'rules' && admin && <BusinessRulesTab />}
      {tab === 'integrations' && admin && <IntegrationsTab />}
      {tab === 'security' && admin && <SecurityTab />}
      {tab === 'notifications' && admin && <NotificationsPointer />}
      {tab === 'roles' && <RolesTab canSeeCounts={can('ADMIN')} />}
      {tab === 'audit' && <AuditTab />}
      {tab === 'account' && <AccountTab />}
    </>
  );
}
