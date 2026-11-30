import { useTranslation } from 'react-i18next';
import { Pill } from '../ui';
import { ago, dateTime, humanize } from '../../utils/format';
import { useSharedLabels } from '../../i18n/shared';
import type { AuditEvent } from '../../types/models';

/** Timeline of audit events; `showModule` adds the coloured module tag used on the dashboard. */
export function ActivityList({ rows, showModule, empty }: { rows?: AuditEvent[]; showModule?: boolean; empty?: string }) {
  const { t } = useTranslation();
  const S = useSharedLabels();
  if (!rows?.length) return <p className="muted pad">{empty ?? t('ui.activity.none')}</p>;
  return (
    <ul className={`timeline ${showModule ? '' : 'compact'}`}>
      {rows.map((e, i) => {
        const [module, tone] = S.module(e.entity_type ?? '');
        return (
          <li key={e.id ?? i} className={`dot-${tone}`}>
            <span className="when">{ago(e.created_at)}</span>
            <div><b>{t(`audit.actions.${e.action}`, { defaultValue: humanize(e.action) })}</b><small>{[e.actor_name, e.details].filter(Boolean).join(' · ') || dateTime(e.created_at)}</small></div>
            {showModule && module && <Pill tone={tone}>{module}</Pill>}
          </li>
        );
      })}
    </ul>
  );
}
