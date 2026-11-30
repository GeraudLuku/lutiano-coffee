import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { stocktakesApi } from '../../../api/services';
import { useAction } from '../../../hooks/useAction';
import { Field, FormModal, Note } from '../../../components/ui';
import { CENTRAL } from '../../../utils/inventoryLabels';
import type { Operation } from '../../../types/models';

/** Starts a count: the expected quantities are recorded now, then you enter what you find. */
export function StartStocktakeModal({ operations, onClose }: { operations: Operation[]; onClose: () => void }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [location, setLocation] = useState(CENTRAL);
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();

  async function submit() {
    const st = await run(() => stocktakesApi.start(location === CENTRAL ? null : location, note), t('inventory.startCount.started'));
    if (st) nav(`/inventory/stocktakes/${st.id}`);
  }

  return (
    <FormModal title={t('inventory.startCount.title')} submitLabel={t('inventory.startCount.submit')} busy={busy} error={error} onSubmit={submit} onClose={onClose}>
      <Field label={t('inventory.startCount.locationToCount')} required>
        <select className="input" value={location} onChange={e => setLocation(e.target.value)}>
          <option value={CENTRAL}>{t('inventory.startCount.central')}</option>
          {operations.filter(o => o.active).map(o => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
        </select>
      </Field>
      <Field label={t('inventory.startCount.note')}><input className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder={t('inventory.startCount.notePlaceholder')} /></Field>
      <Note>{t('inventory.startCount.info')}</Note>
    </FormModal>
  );
}
