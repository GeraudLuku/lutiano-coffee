import { useTranslation } from 'react-i18next';
import { Banknote, Smartphone } from 'lucide-react';
import { Pill } from '../../components/ui';
import type { PaymentStatus } from '../../types/models';

const STATUS_TONE: Record<PaymentStatus, string> = { PENDING: 'amber', CONFIRMED: 'green', FAILED: 'red', CANCELLED: 'grey' };

export const PaymentStatusPill = ({ status }: { status: PaymentStatus }) => {
  const { t } = useTranslation();
  return <Pill tone={STATUS_TONE[status]}>{t(`payments.status.${status}`)}</Pill>;
};

export const MethodIcon = ({ code, size = 18 }: { code: string; size?: number }) =>
  code === 'CASH' ? <Banknote size={size} aria-hidden="true" /> : <Smartphone size={size} aria-hidden="true" />;

export const MethodPill = ({ code, label }: { code: string; label: string }) => (
  <Pill tone={code === 'CASH' ? 'green' : code === 'MTN_MOMO' ? 'gold' : 'amber'}><MethodIcon code={code} size={12} />{label}</Pill>
);
