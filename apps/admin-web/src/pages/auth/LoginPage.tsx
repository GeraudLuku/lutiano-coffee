import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { authApi } from '../../api/services';
import { useAuth } from '../../auth/AuthContext';
import { Logo } from '../../components/ui';
import { errorMessage } from '../../utils/errors';
import type { MfaChallenge } from '../../types/models';

export function LoginPage() {
  const { signIn, confirmCode } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const c = await signIn(email, password);
      if (c) { setChallenge(c); setWait(c.resendAfterSeconds); }
    } catch (x) { setError(errorMessage(x)); } finally { setBusy(false); }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try { await confirmCode(challenge!.challenge, code); } catch (x) { setError(errorMessage(x)); } finally { setBusy(false); }
  }

  async function resend() {
    setError('');
    try { setWait((await authApi.resendMfa(challenge!.challenge)).resendAfterSeconds); setCode(''); } catch (x) { setError(errorMessage(x)); }
  }

  const back = () => { setChallenge(null); setCode(''); setError(''); setPassword(''); };

  return (
    <div className="login">
      <div className="login-brand"><Logo size={64} /><b>LUTIANO</b><small>Business OS</small></div>
      {challenge ? (
        <form onSubmit={verify} className="login-card">
          <h1>{t('login.confirmTitle')}</h1>
          <p>{t('login.codeSent', { phone: challenge.phone })}{challenge.enrolment ? t('login.enrolment') : ''}</p>
          <label className="input-icon"><ShieldCheck size={17} aria-hidden="true" />
            <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder={t('login.codePlaceholder')} aria-label={t('login.codeLabel')} autoFocus
              value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} required />
          </label>
          {error && <div className="error-note" role="alert">{error}</div>}
          <button className="btn gold block" disabled={busy || code.length !== 6}>{busy ? t('login.checking') : t('login.verify')}</button>
          <div className="login-links">
            <button type="button" className="link-btn" disabled={wait > 0} onClick={resend}>{wait > 0 ? t('login.resendIn', { seconds: wait }) : t('login.resend')}</button>
            <button type="button" className="link-btn" onClick={back}>{t('login.back')}</button>
          </div>
        </form>
      ) : (
        <form onSubmit={submit} className="login-card">
          <h1>{t('login.welcome')}</h1>
          <p>{t('login.subtitle')}</p>
          <label className="input-icon"><Mail size={17} aria-hidden="true" />
            <input type="email" autoComplete="username" placeholder={t('login.emailPlaceholder')} aria-label={t('login.emailLabel')} value={email} onChange={e => setEmail(e.target.value)} required />
          </label>
          <label className="input-icon"><Lock size={17} aria-hidden="true" />
            <input type={show ? 'text' : 'password'} autoComplete="current-password" placeholder={t('login.password')} aria-label={t('login.password')} value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" className="icon-btn" onClick={() => setShow(s => !s)} aria-label={show ? t('login.hidePassword') : t('login.showPassword')}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
          </label>
          {error && <div className="error-note" role="alert">{error}</div>}
          <button className="btn gold block" disabled={busy}>{busy ? t('login.signingIn') : t('login.signIn')}</button>
          <small className="muted">{t('login.forgot')}</small>
        </form>
      )}
    </div>
  );
}
