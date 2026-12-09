import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Activity, AlertTriangle } from 'lucide-react';
import { num } from '../../utils/format';
import type { Attention } from '../../types/models';

/** Operational exceptions (replaces the design's "System Health" card, which has no data source yet). */
export function AttentionList({ attention, openShifts, inactiveSellers }: { attention: Attention; openShifts: number; inactiveSellers: number }) {
  const { t } = useTranslation();
  const a = 'dashboard.attention';
  const rows: [string, number, string, boolean][] = [
    [t(`${a}.waitingApproval`), attention.pendingApprovals, '/inventory?tab=approvals', true],
    [t(`${a}.inTransit`), attention.inTransit, '/inventory?tab=transfers', false],
    [t(`${a}.discrepancies`), attention.discrepancies, '/inventory?tab=discrepancies', true],
    [t(`${a}.cashVariances`), attention.cashVariances, '/sales/shifts', true],
    [t(`${a}.lowStock`), attention.lowStockOperations, '/inventory?tab=locations', true],
    [t(`${a}.inactive`), inactiveSellers, '#inactive-sellers', true],
    [t(`${a}.openShifts`), openShifts, '/sales/shifts', false],
  ];
  return (
    <ul className="attention">
      {rows.map(([label, n, to, isProblem]) => {
        const warn = isProblem && n > 0;
        return (
          <li key={label}><Link to={to} onClick={to.startsWith('#') ? e => { e.preventDefault(); document.querySelector(to)?.scrollIntoView({ behavior: 'smooth' }); } : undefined}>
            {warn ? <AlertTriangle size={18} className="warn-ic" /> : <Activity size={18} className="ok-ic" />}
            <span>{label}</span><b className={warn ? 'warn' : ''}>{num(n)}</b>
          </Link></li>
        );
      })}
    </ul>
  );
}
