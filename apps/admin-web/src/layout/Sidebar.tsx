import { Link, NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { businessApi } from '../api/services';
import { useAuth } from '../auth/AuthContext';
import { useLoad } from '../hooks/useLoad';
import { Logo } from '../components/ui';
import { NAVIGATION } from './navigation';

export function Sidebar() {
  const { can } = useAuth();
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const business = useLoad(() => businessApi.get(), []);
  return (
    <aside className="sidebar">
      <div className="brand"><Logo size={46} /><b>LUTIANO</b><small>Business OS</small>{can('ADMIN') && <span className="brand-chip">{t('brand.adminPortal')}</span>}</div>
      <nav aria-label={t('ui.main')}>
        {NAVIGATION.filter(n => can(...n.roles)).map(n => {
          const active = n.to === '/' ? pathname === '/' : pathname.startsWith(n.to);
          return (
            <div key={n.to}>
              <NavLink to={n.to} end={n.to === '/'} className={active ? 'nav-item active' : 'nav-item'}>
                <n.icon size={19} />{t(n.label)}{n.children && <ChevronDown size={15} className="chev" />}
              </NavLink>
              {n.children && active && (
                <div className="subnav">
                  {n.children.filter(c => !c.roles || can(...c.roles)).map(c => (
                    <NavLink key={c.to} to={c.to} end className={({ isActive }) => (isActive ? 'active' : '')}>{t(c.label)}</NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      {business.data?.description && (
        <Link to="/products" className="promo">
          <Logo size={26} />
          <b>{business.data.description}</b>
          <span>{t('nav.viewProducts')} <ArrowRight size={14} /></span>
        </Link>
      )}
    </aside>
  );
}
