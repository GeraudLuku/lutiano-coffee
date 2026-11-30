import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BellRing, Radio } from 'lucide-react';
import { notificationsApi } from '../../api/services';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { ErrorNote, Facts, Loading, Note, Panel, Pill, Switch } from '../../components/ui';
import { useSharedLabels } from '../../i18n/shared';

/** How SMS is sent right now, and who receives "waiting for approval" messages. */
export function SettingsTab() {
  const { t } = useTranslation();
  const S = useSharedLabels();
  const s = 'notifications.settings';
  const { data, error, loading, reload } = useLoad(() => notificationsApi.settings(), []);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const { busy, error: saveError, run } = useAction();
  useEffect(() => { if (data) setChosen(new Set(data.approvers.filter(a => a.approval_alerts).map(a => a.id))); }, [data]);
  if (loading && !data) return <Loading />;
  const toggle = (id: string, on: boolean) => setChosen(prev => { const n = new Set(prev); if (on) n.add(id); else n.delete(id); return n; });
  const dirty = data ? data.approvers.some(a => a.approval_alerts !== chosen.has(a.id)) : false;
  return (
    <>
      <ErrorNote error={error} retry={reload} />
      <Panel title={t(`${s}.smsChannel`)} icon={<Radio size={19} />}>
        <Facts items={[
          [t(`${s}.mode`), data?.mode === 'live' ? <Pill tone="green">{t(`${s}.live`)}</Pill> : <Pill tone="purple">{t(`${s}.dev`)}</Pill>],
          [t(`${s}.senderName`), data?.sender_id ?? '—'],
          [t(`${s}.push`), <Pill tone="grey">{t(`${s}.pushNotAvailable`)}</Pill>],
        ]} />
        {data?.mode === 'dev' && <Note tone="warn">{t(`${s}.devNote`)}</Note>}
      </Panel>
      <Panel title={t(`${s}.approvalAlerts`)} icon={<BellRing size={19} />}>
        <Note>{t(`${s}.approvalNote`)}</Note>
        <ErrorNote error={saveError} />
        <ul className="check-list">
          {(data?.approvers ?? []).map(a => (
            <li key={a.id}>
              <span>{a.full_name}<small className="block">{S.role(a.role)} · {a.has_phone ? a.phone_masked : t(`${s}.noPhone`)}</small></span>
              <Switch checked={chosen.has(a.id)} onChange={on => toggle(a.id, on)} disabled={!a.has_phone} label={chosen.has(a.id) ? t(`${s}.receives`) : t(`${s}.off`)} />
            </li>
          ))}
        </ul>
        <div className="form-actions"><button className="btn gold" disabled={!dirty || busy} onClick={async () => { if (await run(() => notificationsApi.saveApprovers([...chosen]), t(`${s}.saved`))) reload(); }}>{busy ? t(`${s}.saving`) : t(`${s}.save`)}</button></div>
      </Panel>
    </>
  );
}
