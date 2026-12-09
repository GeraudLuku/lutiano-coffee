import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react';
import { dashboardApi, INBOX_CHANGED, notificationsApi } from '../api/services';
import { useOutsideClick } from '../hooks/useOutsideClick';
import { ago } from '../utils/format';
import { notificationLink } from '../utils/notifications';
import type { Attention, InboxMessage } from '../types/models';

/** Work that needs attention: the counter key, its translation key and where it leads. */
const ITEMS: [keyof Attention, string, string][] = [
  ['pendingApprovals', 'alerts.inventoryApprovals', '/inventory?tab=approvals'],
  ['inTransit', 'alerts.inTransit', '/inventory?tab=transfers'],
  ['discrepancies', 'alerts.discrepancies', '/inventory?tab=discrepancies'],
  ['cashVariances', 'alerts.cashVariances', '/sales/shifts'],
  ['lowStockCentral', 'alerts.lowStockCentral', '/inventory'],
  ['lowStockOperations', 'alerts.lowStockOperations', '/inventory?tab=locations'],
];
const RECENT = 5;

/**
 * Bell menu: the person's latest messages (unread first marked, dismissed once opened) and the work that needs attention
 * (counters from the dashboard, which clear themselves when the work is done). Refreshed on navigation.
 */
export function AlertsMenu() {
  const nav = useNavigate();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [att, setAtt] = useState<Attention | null>(null);
  const [recent, setRecent] = useState<InboxMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClick(ref, useCallback(() => setOpen(false), []));
  const load = useCallback(() => {
    dashboardApi.get({ days: 30 }).then(d => setAtt(d.attention)).catch(() => setAtt(null));
    notificationsApi.mine({ page: 1, size: RECENT }).then(p => { setRecent(p.items); setUnread(p.summary?.unread ?? 0); }).catch(() => { setRecent([]); setUnread(0); });
  }, []);
  useEffect(load, [load, pathname]);
  // Refresh when messages are read elsewhere (the Inbox page) and every minute for new ones.
  useEffect(() => {
    window.addEventListener(INBOX_CHANGED, load);
    const timer = setInterval(load, 60_000);
    return () => { window.removeEventListener(INBOX_CHANGED, load); clearInterval(timer); };
  }, [load]);
  const active = att ? ITEMS.filter(([k]) => att[k] > 0) : [];
  // The badge counts unread messages only. "Needs attention" items are work queues that clear when the work is done, so they stay in the menu without keeping the badge lit.
  const badge = unread;
  const go = (to: string) => { nav(to); setOpen(false); };
  const read = async (m: InboxMessage) => {
    if (!m.read_at) { await notificationsApi.markRead(m.id).catch(() => undefined); load(); }
    go(notificationLink(m.related_type, m.related_id) ?? '/notifications');
  };
  return (
    <div className="notif" ref={ref}>
      <button className="icon-btn" aria-label={t('alerts.bell', { count: badge })} aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Bell size={21} />{badge > 0 && <span className="badge">{badge}</span>}
      </button>
      {open && (
        <div className="dropdown notif-list">
          <div className="notif-body">
            <h4>{t('alerts.recent')}{unread > 0 ? ` · ${t('alerts.unread', { count: unread })}` : ''}</h4>
            {recent.length === 0 ? <p className="muted">{t('alerts.noMessages')}</p>
              : recent.map(m => (
                <button key={m.id} className={`notif-msg${m.read_at ? '' : ' unread'}`} onClick={() => read(m)}>
                  <b className="ellip">{m.event_name}</b><span className="notif-text">{m.body}</span><small>{ago(m.created_at)}</small>
                </button>))}
            <h4 className="sub">{t('alerts.needsAttention')}</h4>
            {active.length === 0 ? <p className="muted">{t('alerts.nothing')}</p>
              : active.map(([k, label, to]) => <button key={k} className="notif-work" onClick={() => go(to)}><b>{att![k]}</b><span className="ellip">{t(label)}</span></button>)}
          </div>
          <div className="notif-foot">
            {unread > 0 && <button className="notif-all" onClick={async () => { await notificationsApi.markRead().catch(() => undefined); load(); }}>{t('alerts.markAll')}</button>}
            <button className="notif-all" onClick={() => go('/notifications')}>{t('alerts.viewAll')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
