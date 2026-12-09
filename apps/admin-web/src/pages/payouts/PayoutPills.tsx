import { useTranslation } from 'react-i18next';
import { Pill } from '../../components/ui';
import { payoutLabels } from '../../i18n/labels';
import type { DestinationStatus, PayoutStatus } from '../../types/models';

export const PayoutStatusPill = ({ status }: { status: PayoutStatus }) => {
  const { t } = useTranslation();
  const [label, tone] = payoutLabels(t).status[status];
  return <Pill tone={tone}>{label}</Pill>;
};

export const DestinationStatusPill = ({ status }: { status: DestinationStatus }) => {
  const { t } = useTranslation();
  const [label, tone] = payoutLabels(t).destination[status];
  return <Pill tone={tone}>{label}</Pill>;
};
