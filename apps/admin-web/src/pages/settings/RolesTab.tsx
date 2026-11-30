import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Shield, UserRound } from 'lucide-react';
import { staffApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { Panel } from '../../components/ui';
import { useSharedLabels } from '../../i18n/shared';
import type { Role } from '../../types/models';
import { PermissionList } from '../users/PermissionList';
import { ROLES } from '../../utils/codes';

export function RolesTab({ canSeeCounts }: { canSeeCounts: boolean }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const [role, setRole] = useState<Role>('ADMIN');
  const staff = useLoad(() => (canSeeCounts ? staffApi.all() : Promise.resolve([])), [canSeeCounts]);
  const count = (r: Role) => (staff.data ?? []).filter(s => s.role === r).length;
  return (
    <div className="grid-roles">
      <Panel title={t('settings.roles.title')} icon={<Shield size={19} />}>
        <ul className="role-list">
          {ROLES.map(r => (
            <li key={r}><button className={role === r ? 'active' : ''} onClick={() => setRole(r)}>
              <UserRound size={18} /><span><b>{S.role(r)}</b><small>{S.roleDescription(r)}</small></span>
              {canSeeCounts && <em>{t('settings.roles.users', { count: count(r) })}</em>}
            </button></li>
          ))}
        </ul>
      </Panel>
      <Panel title={t('settings.roles.permissionsTitle', { role: S.role(role) })} icon={<Shield size={19} />}>
        <PermissionList role={role} />
        <p className="muted small">{t('settings.roles.note')}</p>
      </Panel>
    </div>
  );
}
