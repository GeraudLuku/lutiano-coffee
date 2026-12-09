import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyRound, User } from 'lucide-react';
import { authApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { useAction } from '../../hooks/useAction';
import { ErrorNote, Facts, Field, Panel } from '../../components/ui';
import { RolePill } from '../../components/domain';

export function AccountTab() {
  const { t } = useTranslation();
  const a = 'settings.account';
  const { session } = useAuth();
  const user = session!.user;
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const { busy, error, setError, run } = useAction();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next !== confirm) { setError(t(`${a}.mismatch`)); return; }
    if (await run(() => authApi.changePassword(current, next), t(`${a}.changed`))) { setCurrent(''); setNext(''); setConfirm(''); }
  }

  return (
    <div className="grid-2">
      <Panel title={t(`${a}.profile`)} icon={<User size={19} />}>
        <Facts items={[[t(`${a}.name`), user.full_name], [t(`${a}.email`), user.email], [t(`${a}.phone`), user.phone ?? '—'], [t(`${a}.role`), <RolePill role={user.role} />]]} />
        <p className="muted small">{t(`${a}.askAdmin`)}</p>
      </Panel>
      <Panel title={t(`${a}.changePassword`)} icon={<KeyRound size={19} />}>
        <form className="stack" onSubmit={submit}>
          <Field label={t(`${a}.current`)} required><input className="input" type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} required /></Field>
          <Field label={t(`${a}.new`)} required hint={t(`${a}.newHint`)}><input className="input" type="password" autoComplete="new-password" minLength={10} maxLength={72} value={next} onChange={e => setNext(e.target.value)} required /></Field>
          <Field label={t(`${a}.confirm`)} required><input className="input" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required /></Field>
          <ErrorNote error={error} />
          <div><button className="btn gold" disabled={busy}>{busy ? t(`${a}.saving`) : t(`${a}.submit`)}</button></div>
        </form>
      </Panel>
    </div>
  );
}
