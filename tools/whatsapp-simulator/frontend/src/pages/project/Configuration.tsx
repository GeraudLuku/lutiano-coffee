import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Badge, Button, Card, CopyButton, ErrorText, Field, Input, Modal, Notice, Select } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import { dateTime } from "../../lib/format";
import type { ProjectSettings } from "../../lib/types";
import { Scenarios } from "./Scenarios";

type Credentials = { accessToken: string; appSecret: string; verifyToken: string };
type Detail = { apiBaseUrl: string; credentials: Credentials; project: { clockOffsetMs: number; settings: ProjectSettings } };

const LABELS: Record<keyof Credentials, string> = {
  accessToken: "Access token",
  appSecret: "App secret (signs webhooks)",
  verifyToken: "Verify token",
};

export default function ConfigurationTab() {
  const { projectId, project, reload } = useProject();
  const navigate = useNavigate();
  const detail = useAsync(() => api.get<Detail>(`/api/projects/${projectId}`), [projectId]);
  const [revealed, setRevealed] = useState<Credentials | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; status: number | null; error: string | null; responseBody: string | null } | null>(null);
  const [settings, setSettings] = useState<ProjectSettings | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState("");

  const d = detail.data;
  const currentSettings = settings ?? project.settings;

  async function reveal() {
    setError(null);
    try {
      setRevealed((await api.get<{ credentials: Credentials }>(`/api/projects/${projectId}/secrets`)).credentials);
    } catch (e) {
      setError(e);
    }
  }

  async function rotate(kind: "access_token" | "app_secret" | "verify_token") {
    if (!window.confirm("Rotate this credential? Applications using the old value will be refused immediately.")) return;
    setError(null);
    try {
      await api.post(`/api/projects/${projectId}/secrets/${kind}/rotate`);
      setRevealed(null);
      setNotice("Credential rotated. Update your application with the new value.");
      detail.reload();
    } catch (e) {
      setError(e);
    }
  }

  async function saveWebhook(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.patch(`/api/projects/${projectId}`, { webhookUrl: webhookUrl || null });
      setWebhookUrl(null);
      setNotice("Webhook URL saved. Run the connection test to verify it.");
      reload();
    } catch (err) {
      setError(err);
    }
  }

  async function testWebhook() {
    setError(null);
    setTestResult(null);
    try {
      const r = await api.post<{ ok: boolean; status: number | null; error: string | null; responseBody: string | null }>(`/api/projects/${projectId}/test-webhook`);
      setTestResult(r);
      reload();
    } catch (err) {
      setError(err);
    }
  }

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.patch(`/api/projects/${projectId}`, { settings: currentSettings });
      setSettings(null);
      setNotice("Settings saved.");
      reload();
    } catch (err) {
      setError(err);
    }
  }

  async function setStatus(status: "active" | "disabled") {
    setError(null);
    try {
      await api.patch(`/api/projects/${projectId}`, { status });
      reload();
    } catch (err) {
      setError(err);
    }
  }

  async function moveClock(body: { advanceMs?: number; reset?: boolean }) {
    setError(null);
    try {
      await api.post(`/api/projects/${projectId}/clock`, body);
      detail.reload();
      reload();
    } catch (err) {
      setError(err);
    }
  }

  async function deleteProject(e: FormEvent) {
    e.preventDefault();
    try {
      await api.delete(`/api/projects/${projectId}`, { confirmName });
      navigate("/projects");
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="space-y-6">
      <ErrorText error={error ?? detail.error} />
      {notice && <Notice tone="success">{notice}</Notice>}

      <Card title="API base URL and simulated credentials">
        {d && (
          <div className="space-y-5">
            <Notice tone="warn">These credentials are simulated. They are not valid with Meta and must never be used against production.</Notice>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Simulator API base URL</span>
                <CopyButton text={d.apiBaseUrl} />
              </div>
              <code className="block break-all rounded-md bg-slate-100 px-3 py-2 font-mono text-sm">{d.apiBaseUrl}/{project.apiVersion}</code>
            </div>
            <div className="space-y-3">
              {(Object.keys(LABELS) as (keyof Credentials)[]).map((k) => (
                <div key={k} className="flex flex-wrap items-center gap-3">
                  <div className="w-56 text-sm text-slate-600">{LABELS[k]}</div>
                  <code className="min-w-0 flex-1 truncate rounded-md bg-slate-100 px-3 py-2 font-mono text-xs">{revealed ? revealed[k] : d.credentials[k]}</code>
                  {revealed && <CopyButton text={revealed[k]} />}
                  <Button variant="ghost" size="sm" onClick={() => rotate(k === "accessToken" ? "access_token" : k === "appSecret" ? "app_secret" : "verify_token")}>Rotate</Button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              {revealed ? <Button variant="secondary" onClick={() => setRevealed(null)}>Hide values</Button> : <Button variant="secondary" onClick={reveal}>Reveal values</Button>}
            </div>
          </div>
        )}
      </Card>

      <Card
        title="Webhook"
        actions={<Badge value={project.webhookVerifiedAt ? "approved" : "pending"}>{project.webhookVerifiedAt ? "Verified" : "Not verified"}</Badge>}
      >
        <form onSubmit={saveWebhook} className="flex flex-wrap items-end gap-3">
          <div className="min-w-72 flex-1">
            <Field label="Callback URL" hint="HTTPS for remote hosts. Local http://localhost is allowed only when the simulator is configured for local development.">
              <Input type="url" placeholder="https://your-app.example.com/webhooks/whatsapp" value={webhookUrl ?? project.webhookUrl ?? ""} onChange={(e) => setWebhookUrl(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" variant="secondary" disabled={webhookUrl === null}>Save URL</Button>
          <Button type="button" onClick={testWebhook} disabled={!project.webhookUrl}>Test connection</Button>
        </form>
        {testResult && (
          <div className="mt-4">
            <Notice tone={testResult.ok ? "success" : "error"}>
              {testResult.ok
                ? "Verification passed: the application echoed the challenge."
                : `Verification failed${testResult.status ? ` with HTTP ${testResult.status}` : ""}${testResult.error ? `: ${testResult.error}` : ""}.`}
            </Notice>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">The handshake sends GET ?hub.mode=subscribe&amp;hub.challenge=…&amp;hub.verify_token=… and expects the challenge back. Deliveries are signed with X-Hub-Signature-256.</p>
      </Card>

      <Card
        title="Project settings"
        actions={<Button variant="secondary" size="sm" onClick={() => setStatus(project.status === "active" ? "disabled" : "active")}>{project.status === "active" ? "Disable project" : "Enable project"}</Button>}
      >
        {d && (
          <form onSubmit={saveSettings} className="grid gap-4 md:grid-cols-2">
            <Field label="Customer-service window (hours)" hint="WhatsApp's default is 24.">
              <Input type="number" min={1} max={720} value={currentSettings.sessionWindowHours} onChange={(e) => setSettings({ ...currentSettings, sessionWindowHours: Number(e.target.value) })} />
            </Field>
            <Field label="Delivered status delay (ms)" hint="How long after 'sent' the message becomes 'delivered' when auto-advance is on.">
              <Input type="number" min={0} max={60000} value={currentSettings.deliveryDelayMs} onChange={(e) => setSettings({ ...currentSettings, deliveryDelayMs: Number(e.target.value) })} />
            </Field>
            <Field label="Enforce the window for free-form messages">
              <Select value={String(currentSettings.enforceSessionWindow)} onChange={(e) => setSettings({ ...currentSettings, enforceSessionWindow: e.target.value === "true" })}>
                <option value="true">Yes (recommended)</option>
                <option value="false">No</option>
              </Select>
            </Field>
            <Field label="Automatically advance sent → delivered" hint="Read is always set manually.">
              <Select value={String(currentSettings.autoAdvanceStatuses)} onChange={(e) => setSettings({ ...currentSettings, autoAdvanceStatuses: e.target.value === "true" })}>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </Select>
            </Field>
            <div className="md:col-span-2 flex justify-end">
              <Button type="submit" disabled={!settings}>Save settings</Button>
            </div>
          </form>
        )}
      </Card>

      <Card title="Simulated clock" actions={<span className="text-xs text-slate-500">Offset {Math.round((d?.project.clockOffsetMs ?? 0) / 60000)} min</span>}>
        <p className="text-sm text-slate-600">Advance simulated time to test the 24-hour customer-service window and retry timing without waiting.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => moveClock({ advanceMs: 60 * 60 * 1000 })}>+1 hour</Button>
          <Button variant="secondary" onClick={() => moveClock({ advanceMs: 25 * 60 * 60 * 1000 })}>+25 hours (close the window)</Button>
          <Button variant="ghost" onClick={() => moveClock({ reset: true })}>Reset clock</Button>
        </div>
      </Card>

      <Scenarios />

      <Card title="Danger zone">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium">Delete this project</div>
            <div className="text-xs text-slate-500">Removes its numbers, contacts, messages, media, API logs and webhook history. Created {dateTime(project.createdAt)}.</div>
          </div>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>Delete project</Button>
        </div>
      </Card>

      <Modal
        open={deleteOpen}
        title="Delete project"
        onClose={() => setDeleteOpen(false)}
        footer={<><Button variant="secondary" onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" disabled={confirmName !== project.name} type="submit" form="delete-project">Delete permanently</Button></>}
      >
        <form id="delete-project" onSubmit={deleteProject} className="space-y-3">
          <p className="text-sm text-slate-700">This cannot be undone. Type <strong>{project.name}</strong> to confirm.</p>
          <Input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} aria-label="Confirm project name" />
        </form>
      </Modal>
    </div>
  );
}
