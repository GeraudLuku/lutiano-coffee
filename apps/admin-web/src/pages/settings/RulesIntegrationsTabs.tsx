import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, KeyRound, Plug, ShieldCheck } from 'lucide-react';
import { businessApi, notificationsApi, payoutsApi, paymentsApi, refundsApi } from '../../api/services';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Facts, Loading, Note, Panel, Pill } from '../../components/ui';
import { xaf } from '../../utils/format';

/** Settings → Business Rules: the controls that apply to money and stock, with their current values. */
export function BusinessRulesTab() {
  const { t } = useTranslation();
  const r = 'settings.rules';
  const refunds = useLoad(() => refundsApi.settings(), []);
  const payouts = useLoad(() => payoutsApi.settings(), []);
  if ((refunds.loading && !refunds.data) || (payouts.loading && !payouts.data)) return <Loading />;
  return (
    <Panel title={t(`${r}.title`)} icon={<ShieldCheck size={19} />}>
      <ErrorNote error={refunds.error || payouts.error} />
      <Facts items={[
        [t(`${r}.refunds`), refunds.data?.secondApprover ? t(`${r}.refundsSecond`) : t(`${r}.refundsSelf`)],
        [t(`${r}.payouts`), payouts.data ? (payouts.data.approvalThresholdXaf === 0 ? t(`${r}.payoutsEvery`) : t(`${r}.payoutsAbove`, { amount: xaf(payouts.data.approvalThresholdXaf) })) : '—'],
        [t(`${r}.transfers`), t(`${r}.transfersValue`)],
        [t(`${r}.refundStock`), t(`${r}.refundStockValue`)],
        [t(`${r}.cash`), t(`${r}.cashValue`)],
        [t(`${r}.commissions`), t(`${r}.commissionsValue`)],
      ]} />
      <Note>{t(`${r}.changeRulePrefix`)} <Link className="link" to="/payouts?tab=settings">{t(`${r}.payoutRuleLink`)}</Link>.</Note>
    </Panel>
  );
}

/** Settings → Integrations: the outside services the platform uses and their status. */
export function IntegrationsTab() {
  const { t } = useTranslation();
  const i = 'settings.integrations';
  const sms = useLoad(() => notificationsApi.settings(), []);
  const methods = useLoad(() => paymentsApi.methods(), []);
  if (sms.loading && !sms.data) return <Loading />;
  return (
    <>
      <Panel title={t(`${i}.smsTitle`)} icon={<Plug size={19} />}>
        <Facts items={[
          [t(`${i}.mode`), sms.data?.mode === 'live' ? <Pill tone="green">{t(`${i}.live`)}</Pill> : <Pill tone="purple">{t(`${i}.dev`)}</Pill>],
          [t(`${i}.senderName`), sms.data?.sender_id ?? '—'],
        ]} />
        <Note>{t(`${i}.smsNote`)}</Note>
      </Panel>
      <Panel title={t(`${i}.momoTitle`)} icon={<Plug size={19} />}>
        <Facts items={(methods.data ?? []).filter(m => m.provider).map(m => [m.label, m.available && m.enabled ? <Pill tone="green">{t(`${i}.enabled`)}</Pill> : <Pill tone="grey">{t(`${i}.notAvailable`)}</Pill>] as [string, JSX.Element])} />
      </Panel>
    </>
  );
}

/** Settings → Security. */
export function SecurityTab() {
  const { t } = useTranslation();
  const s = 'settings.security';
  const { data, error, loading } = useLoad(() => businessApi.security(), []);
  if (loading && !data) return <Loading />;
  return (
    <Panel title={t(`${s}.title`)} icon={<KeyRound size={19} />}>
      <ErrorNote error={error} />
      <Facts items={[
        [t(`${s}.adminSignIn`), data ? (data.mfaEnabled ? t(`${s}.passwordSms`, { length: data.codeLength }) : t(`${s}.passwordOnly`)) : '—'],
        [t(`${s}.signInCode`), data ? t(`${s}.codeValid`, { minutes: data.codeMinutes, tries: data.maxAttempts }) : '—'],
        [t(`${s}.sessions`), data ? t(`${s}.sessionsValue`, { hours: data.sessionHours }) : '—'],
        [t(`${s}.lostPhone`), t(`${s}.lostPhoneValue`)],
        [t(`${s}.permissions`), t(`${s}.permissionsValue`)],
        [t(`${s}.audit`), t(`${s}.auditValue`)],
      ]} />
    </Panel>
  );
}

/** Settings → Notifications: a pointer to the Notifications page. */
export function NotificationsPointer() {
  const { t } = useTranslation();
  const n = 'settings.notificationsPointer';
  return (
    <Panel title={t(`${n}.title`)} icon={<Bell size={19} />}>
      <p>{t(`${n}.text`)}</p>
      <Link className="btn gold" to="/notifications">{t(`${n}.open`)}</Link>
    </Panel>
  );
}
