import { useTranslation } from 'react-i18next';
import { dateTime } from '../../utils/format';
import type { PaymentEvent } from '../../types/models';
import { PaymentStatusPill } from './PaymentBadges';

/** Append-only payment history, oldest first. */
export function PaymentEventsList({ events }: { events: PaymentEvent[] }) {
  const { t } = useTranslation();
  if (!events.length) return <p className="muted pad">{t('payments.events.none')}</p>;
  return (
    <ul className="timeline compact">
      {events.map(e => (
        <li key={e.id} className="dot-green">
          <span className="when">{dateTime(e.created_at)}</span>
          <div>
            <b>{e.event_type === 'CASH_CONFIRMED' ? t('payments.eventLabel.CASH_CONFIRMED') : e.event_type}</b>
            <small>{[e.source in SOURCES ? t(`payments.source.${e.source}`) : e.source, e.actor_name, e.details].filter(Boolean).join(' · ')}</small>
            {e.to_status && <div><PaymentStatusPill status={e.to_status} /></div>}
          </div>
        </li>
      ))}
    </ul>
  );
}

const SOURCES: Record<string, true> = { SELLER: true, SYSTEM: true, PROVIDER: true, ADMIN: true };
