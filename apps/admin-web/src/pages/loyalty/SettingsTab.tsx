import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, Coins, Power, Timer } from 'lucide-react';
import { loyaltyApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Field, FormGrid, Loading, Note, Panel, Switch, toast } from '../../components/ui';
import { dateTime, num, xaf } from '../../utils/format';

/** Design 8.2 Point Settings, Expiry & Validity and Program Settings. */
export function SettingsTab() {
  const { t } = useTranslation();
  const m = 'loyalty.settings';
  const { data: s, error, loading, reload } = useLoad(() => loyaltyApi.settings(), []);
  const [f, setF] = useState({ programActive: true, basePoints: '', baseAmountXaf: '', pointValueXaf: '', expiryMonths: '', expiryNoticeDays: '', minRedeemPoints: '' });
  const save = useAction();
  const expire = useAction();
  useEffect(() => {
    if (s) setF({ programActive: !!s.program_active, basePoints: String(s.base_points), baseAmountXaf: String(s.base_amount_xaf), pointValueXaf: String(s.point_value_xaf),
      expiryMonths: String(s.expiry_months), expiryNoticeDays: String(s.expiry_notice_days), minRedeemPoints: String(s.min_redeem_points) });
  }, [s]);
  if (loading && !s) return <Loading />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF(prev => ({ ...prev, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await save.run(() => loyaltyApi.saveSettings({
      programActive: f.programActive, basePoints: Number(f.basePoints), baseAmountXaf: Number(f.baseAmountXaf), pointValueXaf: Number(f.pointValueXaf),
      expiryMonths: Number(f.expiryMonths), expiryNoticeDays: Number(f.expiryNoticeDays), minRedeemPoints: Number(f.minRedeemPoints),
    }), t(`${m}.saved`))) reload();
  }

  return (
    <form onSubmit={submit}>
      <ErrorNote error={error || save.error} retry={reload} />
      <div className="grid-2">
        <Panel title={t(`${m}.program`)} icon={<Power size={19} />}>
          <Switch checked={f.programActive} onChange={v => setF(p => ({ ...p, programActive: v }))} label={f.programActive ? t(`${m}.programActive`) : t(`${m}.programPaused`)} />
          <p className="muted small">{t(`${m}.programNote`)}</p>
          {s?.updated_at && <p className="muted small">{t(`${m}.lastChanged`, { date: dateTime(s.updated_at) })}</p>}
        </Panel>
        <Panel title={t(`${m}.pointSettings`)} icon={<Coins size={19} />}>
          <FormGrid>
            <Field label={t(`${m}.defaultPoints`)} required><input className="input" type="number" min={0} value={f.basePoints} onChange={set('basePoints')} required /></Field>
            <Field label={t(`${m}.perAmount`)} required><input className="input" type="number" min={1} value={f.baseAmountXaf} onChange={set('baseAmountXaf')} required /></Field>
            <Field label={t(`${m}.pointValue`)} required hint={t(`${m}.pointValueHint`)}><input className="input" type="number" min={0} value={f.pointValueXaf} onChange={set('pointValueXaf')} required /></Field>
            <Field label={t(`${m}.minRedeem`)} required><input className="input" type="number" min={0} value={f.minRedeemPoints} onChange={set('minRedeemPoints')} required /></Field>
          </FormGrid>
          <Note>{t(`${m}.defaultNote`, { points: num(Number(f.basePoints)), amount: xaf(Number(f.baseAmountXaf) || 0) })}</Note>
        </Panel>
        <Panel title={t(`${m}.expiryTitle`)} icon={<Timer size={19} />}>
          <FormGrid>
            <Field label={t(`${m}.expiryMonths`)} required><input className="input" type="number" min={1} max={120} value={f.expiryMonths} onChange={set('expiryMonths')} required /></Field>
            <Field label={t(`${m}.expiryNoticeDays`)} required hint={t(`${m}.expiryNoticeHint`)}><input className="input" type="number" min={0} max={365} value={f.expiryNoticeDays} onChange={set('expiryNoticeDays')} required /></Field>
          </FormGrid>
          <p className="muted small">{t(`${m}.expiryNote`)}</p>
        </Panel>
        <Panel title={t(`${m}.runTitle`)} icon={<CalendarClock size={19} />}>
          <p className="muted">{t(`${m}.runText`)}</p>
          <ErrorNote error={expire.error} />
          <button type="button" className="btn" disabled={expire.busy}
            onClick={async () => { const r = await expire.run(() => loyaltyApi.expire()); if (r) toast(r.expiredPoints ? t(`${m}.expiredPoints`, { points: num(r.expiredPoints) }) : t(`${m}.nothingToExpire`)); }}>
            {expire.busy ? t(`${m}.running`) : t(`${m}.run`)}
          </button>
        </Panel>
      </div>
      <div className="form-actions"><button className="btn gold" disabled={save.busy}>{save.busy ? t(`${m}.saving`) : t(`${m}.saveSettings`)}</button></div>
    </form>
  );
}
