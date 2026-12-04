import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Button, ErrorText, Field, Input, SimulatedBanner } from "../components/ui";
import { useAsync } from "../lib/use-async";

export default function LoginPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const setup = useAsync(() => api.get<{ setupRequired: boolean }>("/api/auth/setup"), []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const isSetup = setup.data?.setupRequired ?? false;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (isSetup && password !== confirm) {
      setError(new Error("The passwords do not match"));
      return;
    }
    setBusy(true);
    try {
      if (isSetup) await api.post("/api/auth/setup", { email, password });
      const r = await api.post<{ user: { id: string; email: string; role: string } }>("/api/auth/login", { email, password });
      setUser(r.user);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? new Error("Too many attempts. Wait 15 minutes and try again.") : err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SimulatedBanner />
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-6 text-center">
            <h1 className="text-lg font-semibold">WhatsApp Developer Simulator</h1>
            <p className="mt-1 text-sm text-slate-500">
              {setup.loading ? "Checking installation…" : isSetup ? "Create the administrator account to get started." : "Sign in to continue."}
            </p>
          </div>
          <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <Field label="Email">
              <Input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password" hint={isSetup ? "At least 10 characters." : undefined}>
              <Input type="password" required minLength={isSetup ? 10 : 1} autoComplete={isSetup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {isSetup && (
              <Field label="Confirm password">
                <Input type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              </Field>
            )}
            <ErrorText error={error} />
            <Button type="submit" className="w-full" disabled={busy || setup.loading}>
              {isSetup ? "Create administrator and sign in" : "Sign in"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
