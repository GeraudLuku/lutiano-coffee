import { Award, BadgePercent, BarChart3, Target, HandCoins, UserRound, Boxes, CreditCard, LayoutDashboard, Package, Settings, ShoppingCart, Store, Users, type LucideIcon } from 'lucide-react';
import type { Role } from '../types/models';

export interface NavChild { to: string; label: string; roles?: Role[] }
export interface NavItem { to: string; label: string; icon: LucideIcon; roles: Role[]; children?: NavChild[] }

const STAFF: Role[] = ['ADMIN', 'INVENTORY_MANAGER'];

/** Sidebar entries in design order; only modules that exist are listed. */
export const NAVIGATION: NavItem[] = [
  { to: '/', label: 'nav.dashboard', icon: LayoutDashboard, roles: STAFF },
  { to: '/users', label: 'nav.users', icon: Users, roles: ['ADMIN'], children: [{ to: '/users', label: 'nav.allUsers' }, { to: '/users/sellers', label: 'nav.sellers' }, { to: '/users/new', label: 'nav.addUser' }] },
  { to: '/locations', label: 'nav.locations', icon: Store, roles: STAFF, children: [{ to: '/locations', label: 'nav.allLocations' }, { to: '/locations/new', label: 'nav.addLocation', roles: ['ADMIN'] }, { to: '/locations/qr', label: 'nav.qrCodes', roles: ['ADMIN'] }] },
  { to: '/products', label: 'nav.products', icon: Package, roles: STAFF, children: [
    { to: '/products', label: 'nav.catalogue' }, { to: '/products/new', label: 'nav.addProduct', roles: ['ADMIN'] },
    { to: '/products/categories', label: 'nav.categories' }, { to: '/products/addons', label: 'nav.addons' },
  ] },
  { to: '/inventory', label: 'nav.inventory', icon: Boxes, roles: STAFF },
  { to: '/sales', label: 'nav.sales', icon: ShoppingCart, roles: STAFF, children: [
    { to: '/sales', label: 'nav.transactions' }, { to: '/sales/shifts', label: 'nav.cash' }, { to: '/sales/orders', label: 'nav.orders', roles: ['ADMIN'] }, { to: '/sales/refunds', label: 'nav.refunds', roles: ['ADMIN'] },
  ] },
  { to: '/payments', label: 'nav.payments', icon: CreditCard, roles: ['ADMIN'], children: [
    { to: '/payments', label: 'nav.allPayments' }, { to: '/payments/reconciliation', label: 'nav.reconciliation' }, { to: '/payments/methods', label: 'nav.paymentMethods' },
  ] },
  { to: '/customers', label: 'nav.customers', icon: UserRound, roles: ['ADMIN'] },
  { to: '/loyalty', label: 'nav.loyalty', icon: Award, roles: ['ADMIN'] },
  { to: '/commissions', label: 'nav.commissions', icon: BadgePercent, roles: ['ADMIN'] },
  { to: '/targets', label: 'nav.targets', icon: Target, roles: ['ADMIN'] },
  { to: '/payouts', label: 'nav.payouts', icon: HandCoins, roles: ['ADMIN'] },
  { to: '/reports', label: 'nav.reports', icon: BarChart3, roles: ['ADMIN'] },
  { to: '/settings', label: 'nav.settings', icon: Settings, roles: STAFF },
];
