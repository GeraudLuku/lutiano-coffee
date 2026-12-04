import { useState, type FormEvent } from "react";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Select } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import type { Scenario } from "../../lib/types";

const KIND_HELP: Record<string, string> = {
  message_failure: "Outbound messages fail with 131026 (undeliverable). Leave recipients empty to affect everyone.",
  media_unavailable: "Image sends are refused with a media error (131052).",
  webhook_response: "Deliveries are answered with the chosen HTTP status without calling your application.",
  webhook_timeout: "Deliveries time out without calling your application.",
  webhook_delay: "New webhook events wait this many milliseconds before the first attempt.",
  webhook_duplicate: "Each webhook event is delivered this many extra times.",
};

/** Failure simulation. Every scenario is disabled by default. */
export function Scenarios() {
  const { projectId } = useProject();
  const { data, error, reload } = useAsync(() => api.get<{ items: Scenario[] }>(`/api/projects/${projectId}/scenarios`), [projectId]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState("message_failure");
  const [recipients, setRecipients] = useState("");
  const [statusCode, setStatusCode] = useState("500");
  const [delayMs, setDelayMs] = useState("2000");
  const [copies, setCopies] = useState("1");
  const [formError, setFormError] = useState<unknown>(null);

  function configuration(): Record<string, unknown> {
    switch (kind) {
      case "message_failure":
        return { recipients: recipients.split(",").map((s) => s.replace(/\D/g, "")).filter(Boolean) };
      case "webhook_response":
        return { statusCode: Number(statusCode) };
      case "webhook_delay":
        return { delayMs: Number(delayMs) };
      case "webhook_duplicate":
        return { copies: Number(copies) };
      default:
        return {};
    }
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      await api.post(`/api/projects/${projectId}/scenarios`, { name: name || kind, kind, configuration: configuration(), enabled: true });
      setName("");
      reload();
    } catch (err) {
      setFormError(err);
    }
  }

  async function toggle(s: Scenario) {
    await api.patch(`/api/scenarios/${s.id}`, { enabled: !s.enabled }).catch((err) => setFormError(err));
    reload();
  }

  async function remove(s: Scenario) {
    await api.delete(`/api/scenarios/${s.id}`).catch((err) => setFormError(err));
    reload();
  }

  return (
    <Card title="Failure simulation" actions={<span className="text-xs text-slate-500">Disabled by default</span>}>
      <p className="mb-4 text-sm text-slate-600">Turn on a scenario to test how your application handles failures. Scenarios apply until you disable them.</p>
      <ErrorText error={error ?? formError} />
      {data && data.items.length === 0 && <Empty>No scenarios yet.</Empty>}
      {data && data.items.length > 0 && (
        <table className="mb-6 w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="py-2">Name</th><th>Kind</th><th>Configuration</th><th>Enabled</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.items.map((s) => (
              <tr key={s.id}>
                <td className="py-2 font-medium">{s.name}</td>
                <td className="font-mono text-xs">{s.kind}</td>
                <td className="font-mono text-xs text-slate-600">{JSON.stringify(s.configuration)}</td>
                <td><Badge value={s.enabled ? "active" : "disabled"}>{s.enabled ? "On" : "Off"}</Badge></td>
                <td className="space-x-2 text-right">
                  <Button size="sm" variant="secondary" onClick={() => toggle(s)}>{s.enabled ? "Turn off" : "Turn on"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(s)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form onSubmit={create} className="grid gap-4 md:grid-cols-3">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Receiver returns 500" /></Field>
        <Field label="Scenario">
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.keys(KIND_HELP).map((k) => <option key={k} value={k}>{k}</option>)}
          </Select>
        </Field>
        <div>
          {kind === "message_failure" && <Field label="Recipients (optional, comma separated)"><Input value={recipients} onChange={(e) => setRecipients(e.target.value)} placeholder="15551234567" /></Field>}
          {kind === "webhook_response" && (
            <Field label="HTTP status">
              <Select value={statusCode} onChange={(e) => setStatusCode(e.target.value)}>
                {["400", "401", "403", "404", "500"].map((s) => <option key={s}>{s}</option>)}
              </Select>
            </Field>
          )}
          {kind === "webhook_delay" && <Field label="Delay (ms)"><Input type="number" min={0} value={delayMs} onChange={(e) => setDelayMs(e.target.value)} /></Field>}
          {kind === "webhook_duplicate" && <Field label="Extra copies"><Input type="number" min={1} max={5} value={copies} onChange={(e) => setCopies(e.target.value)} /></Field>}
        </div>
        <div className="md:col-span-3 flex items-center justify-between gap-4">
          <p className="text-xs text-slate-500">{KIND_HELP[kind]}</p>
          <Button type="submit">Add scenario</Button>
        </div>
      </form>
    </Card>
  );
}
