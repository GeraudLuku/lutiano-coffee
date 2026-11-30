import { useTranslation } from 'react-i18next';
import { PageHeader } from '../../components/ui';
import { MembersTab } from '../loyalty/MembersTab';

/** Customers: everyone registered with the loyalty programme. Opening one shows their points, purchases and rewards. */
export function CustomersPage() {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t('customers.page.title')} subtitle={t('customers.page.subtitle')} crumbs={[[t('customers.page.crumb')]]} />
      <MembersTab />
    </>
  );
}
