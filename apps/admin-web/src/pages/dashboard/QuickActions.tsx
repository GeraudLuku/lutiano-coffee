import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Boxes, HandCoins, PlusCircle, ShoppingCart, Truck, Zap } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Panel } from '../../components/ui';

export function QuickActions() {
  const { t } = useTranslation();
  const { can } = useAuth();
  const nav = useNavigate();
  const admin = can('ADMIN');
  const q = 'dashboard.quick';
  return (
    <Panel title={t(`${q}.title`)} icon={<Zap size={19} className="gold-ic" />}>
      <div className="quick">
        {admin ? <button className="q gold" onClick={() => nav('/sales/record')}><ShoppingCart /><span>{t(`${q}.recordSale`)}</span></button>
          : <button className="q gold" onClick={() => nav('/inventory?action=receipt')}><Boxes /><span>{t(`${q}.recordStock`)}</span></button>}
        <button className="q navy" onClick={() => nav('/inventory?action=transfer')}><Truck /><span>{t(`${q}.allocateStock`)}</span></button>
        {admin
          ? <button className="q purple" onClick={() => nav('/payouts')}><HandCoins /><span>{t(`${q}.createPayout`)}</span></button>
          : <button className="q purple" onClick={() => nav('/sales')}><ShoppingCart /><span>{t(`${q}.viewSales`)}</span></button>}
        {admin
          ? <button className="q green" onClick={() => nav('/products/new')}><PlusCircle /><span>{t(`${q}.addProduct`)}</span></button>
          : <button className="q green" onClick={() => nav('/sales/shifts')}><ShoppingCart /><span>{t(`${q}.cashShifts`)}</span></button>}
      </div>
    </Panel>
  );
}
