import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { payoutsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Field, Loading, Note, Panel } from '../../components/ui';
import { xaf } from '../../utils/format';

/** The payout approval rule (maker-checker). */
export function SettingsTab({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const { data, error, loading, reload } = useLoad(() => payoutsApi.settings(), []);
  const [value, setValue] = useState('');
  const { busy, error: saveError, setError, run } = useAction();
  useEffect(() => { if (data) setValue(String(data.approvalThresholdXaf)); }, [data]);
  async function save() {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || value === '') { setError(t('payouts.settings.invalid')); return; }
    if (await run(() => payoutsApi.setThreshold(n), t('payouts.settings.saved'))) { reload(); onChanged(); }
  }
  if (loading && !data) return <Loading />;
  const n = Number(value);
  return (
    <Panel title={t('payouts.settings.title')} icon={<ShieldCheck size={19} />}>
      <ErrorNote error={error || saveError} retry={reload} />
      <Note>{t('payouts.settings.note1')} <b>{t('payouts.settings.zeroMeans')}</b>, {t('payouts.settings.note2')}</Note>
      <form className="settings-form" onSubmit={e => { e.preventDefault(); save(); }}>
        <Field label={t('payouts.settings.threshold')} hint={Number.isFinite(n) && value !== '' ? (n === 0 ? t('payouts.settings.everyNeedsSecond') : t('payouts.settings.above', { amount: xaf(n) })) : undefined}>
          <input className="input" type="number" min={0} step={1000} value={value} onChange={e => setValue(e.target.value)} required />
        </Field>
        <button className="btn gold" disabled={busy || value === String(data?.approvalThresholdXaf)}>{busy ? t('payouts.settings.saving') : t('payouts.settings.save')}</button>
      </form>
    </Panel>
  );
}
