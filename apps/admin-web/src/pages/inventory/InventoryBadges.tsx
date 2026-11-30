import { useTranslation } from 'react-i18next';
import { Pill } from '../../components/ui';
import { inventoryLabels } from '../../i18n/labels';
import type { AdjustmentStatus, MovementType, StocktakeStatus, TransferStatus } from '../../types/models';

export const TransferStatusPill = ({ status }: { status: TransferStatus }) => {
  const { t } = useTranslation();
  const [label, tone] = inventoryLabels(t).transferStatus[status];
  return <Pill tone={tone}>{label}</Pill>;
};
export const AdjustmentStatusPill = ({ status }: { status: AdjustmentStatus }) => {
  const { t } = useTranslation();
  const [label, tone] = inventoryLabels(t).adjustmentStatus[status];
  return <Pill tone={tone}>{label}</Pill>;
};
export const StocktakeStatusPill = ({ status }: { status: StocktakeStatus }) => {
  const { t } = useTranslation();
  const [label, tone] = inventoryLabels(t).stocktakeStatus[status];
  return <Pill tone={tone}>{label}</Pill>;
};
export const MovementTypePill = ({ type }: { type: MovementType }) => {
  const { t } = useTranslation();
  const [label, tone] = inventoryLabels(t).movementType[type] ?? [type, 'grey'];
  return <Pill tone={tone}>{label}</Pill>;
};

/** Signed quantity in green (in) or red (out). */
export const Delta = ({ value }: { value: number }) => (
  <b className={value > 0 ? 'delta-in' : value < 0 ? 'delta-out' : ''}>{value > 0 ? `+${value}` : value}</b>
);
