import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSharedLabels } from '../../i18n/shared';
import type { Role } from '../../types/models';

export function PermissionList({ role }: { role: Role }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  return (
    <ul className="perm-list">
      {S.permissions.map(([label, roles]) => {
        const yes = roles.includes(role);
        return <li key={label} className={yes ? 'yes' : 'no'}>{yes ? <Check size={15} aria-label={t('users.permissions.allowed')} /> : <X size={15} aria-label={t('users.permissions.notAllowed')} />}{label}</li>;
      })}
    </ul>
  );
}
