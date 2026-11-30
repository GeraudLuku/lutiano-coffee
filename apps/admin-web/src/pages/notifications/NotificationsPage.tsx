import { useTabParam } from '../../hooks/useUrlParams';
import { useTranslation } from 'react-i18next';
import { PageHeader, Tabs } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { AnnouncementsTab } from './AnnouncementsTab';
import { DeliveryLogTab } from './DeliveryLogTab';
import { InboxTab } from './InboxTab';
import { SupportTab } from './SupportTab';
import { SettingsTab } from './SettingsTab';
import { TemplatesTab } from './TemplatesTab';

const TABS = ['inbox', 'log', 'templates', 'announcements', 'support', 'settings'] as const;
type Tab = (typeof TABS)[number];

/** A14 Notifications: what was sent, the texts, and who receives approval alerts. Opened from the bell in the header. */
export function NotificationsPage() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const tabs = TABS.filter(k => k === 'inbox' || can('ADMIN'));
  const [tab, setTab] = useTabParam(tabs, 'inbox');
  return (
    <>
      <PageHeader title={t('notifications.page.title')} subtitle={t('notifications.page.subtitle')} crumbs={[[t('notifications.page.crumb')]]} />
      <Tabs value={tab} onChange={setTab} tabs={tabs.map(k => [k, t(`notifications.tabs.${k}`)] as [Tab, string])} />
      {tab === 'inbox' && <InboxTab />}
      {tab === 'log' && <DeliveryLogTab />}
      {tab === 'templates' && <TemplatesTab />}
      {tab === 'announcements' && <AnnouncementsTab />}
      {tab === 'support' && <SupportTab />}
      {tab === 'settings' && <SettingsTab />}
    </>
  );
}
