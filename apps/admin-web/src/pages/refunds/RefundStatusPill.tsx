import { useTranslation } from 'react-i18next';
import { Pill } from '../../components/ui';
import { refundLabels } from '../../i18n/labels';
import type { RefundStatus } from '../../types/models';

export const RefundStatusPill = ({ status }: { status: RefundStatus }) => {
  const { t } = useTranslation();
  const [label, tone] = refundLabels(t).status[status];
  return <Pill tone={tone}>{label}</Pill>;
};
