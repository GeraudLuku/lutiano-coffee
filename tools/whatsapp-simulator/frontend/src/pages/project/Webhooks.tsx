import { useState } from "react";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Badge, Button, Card, Empty, ErrorText, Input, JsonView, Pager, Select, Spinner, Notice, CopyButton } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import { dateTime, ms } from "../../lib/format";
import { useProjectRealtime } from "../../lib/realtime";
import type { Delivery, Paged, WebhookEvent } from "../../lib/types";

type EventDetail = { event: WebhookEvent; bodyText: string; deliveries: Delivery[] };
type Scenario = "none" | "500" | "timeout";

/** Webhook inspector: events, payloads, delivery attempts, and retry / replay / duplicate actions. */
export default function WebhooksTab() {
  const { projectId, project, reload } = useProject();
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [scenario, setScenario] = useState<Scenario>("none");
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const qs = new URLSearchParams({ page: String(page), pageSize: "50" });
  if (type) qs.set("type", type);
  if (status) qs.set("status", status);
  if (q) qs.set("q", q);
  const list = useAsync(() => api.get<Paged<WebhookEvent>>(`/api/projects/${projectId}/webhook-events?${qs}`), [projectId, type, status, q, page]);
  const detail = useAsync(async () => (selected ? api.get<EventDetail>(`/api/webhook-events/${selected}`) : null), [selected]);
  useProjectRealtime(projectId, () => { void list.reload(); void detail.reload(); });

  const deliveryScenario = scenario === "none" ? undefined : scenario === "500" ? { kind: "webhook_response", configuration: { statusCode: 500 } } : { kind: "webhook_timeout" };

  async function act(path: string, body: unknown, message: string) {
    setError(null);
    setNotice(null);
    try {
      await api.post(path, body);
      setNotice(message);
      void list.reload();
      void detail.reload();
    } catch (err) {
      setError(err);
    }
  }

  const ev = detail.data?.event;
  return (
    <div className="space-y-6">
      <Card
        title="Webhook endpoint"
        actions={<Badge value={project.webhookVerifiedAt ? "approved" : "pending"}>{project.webhookVerifiedAt ? "Verified" : "Not verified"}</Badge>}
      >
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-mono text-xs text-slate-600">{project.webhookUrl ?? "No webhook URL configured"}</span>
          <Button variant="secondary" size="sm" disabled={!project.webhookUrl} onClick={async () => {
            setError(null);
            try {
              const r = await api.post<{ ok: boolean; status: number | null; error: string | null }>(`/api/projects/${projectId}/test-webhook`);
              setNotice(r.ok ? "Connection test passed." : `Connection test failed${r.status ? ` (HTTP ${r.status})` : ""}${r.error ? `: ${r.error}` : ""}.`);
              reload();
              void list.reload();
            } catch (err) {
              setError(err);
            }
          }}>Test connection</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="w-44"><Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="Event type"><option value="">All types</option><option value="messages">messages</option><option value="statuses">statuses</option><option value="verification">verification</option></Select></div>
          <div className="w-44"><Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status"><option value="">All statuses</option><option value="pending">pending</option><option value="delivered">delivered</option><option value="failed">failed</option></Select></div>
          <div className="min-w-64 flex-1"><Input placeholder="Search by message WAMID or event ID" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search events" /></div>
        </div>
      </Card>

      {notice && <Notice tone="info">{notice}</Notice>}
      <ErrorText error={error ?? list.error} />

      <div className="grid gap-6 xl:grid-cols-[1fr_32rem]">
        <Card title="Events" actions={<span className="text-xs text-slate-500">{list.data?.total ?? 0} total</span>}>
          {list.loading ? <Spinner /> : !list.data || list.data.items.length === 0 ? <Empty>No webhook events yet.</Empty> : (
            <>
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="py-2">Created</th><th>Type</th><th>Status</th><th>Attempts</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.data.items.map((e) => (
                    <tr key={e.id} onClick={() => setSelected(e.id)} className={`cursor-pointer hover:bg-slate-50 ${selected === e.id ? "bg-emerald-50" : ""}`}>
                      <td className="py-2 text-xs text-slate-500">{dateTime(e.createdAt)}</td>
                      <td className="font-mono text-xs">{e.eventType}{e.isReplay ? " (replay)" : ""}</td>
                      <td><Badge value={e.status} /></td>
                      <td className="text-xs tabular-nums">{e.attempts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4"><Pager page={list.data.page} totalPages={list.data.totalPages} onChange={setPage} /></div>
            </>
          )}
        </Card>

        <Card title="Event detail" className="self-start">
          {!ev && <Empty>Select an event to see its payload and delivery attempts.</Empty>}
          {ev && detail.data && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge value={ev.status} />
                <span className="font-mono text-xs">{ev.eventType}</span>
                <span className="text-xs text-slate-500">{dateTime(ev.createdAt)}</span>
              </div>
              {ev.lastError && <Notice tone="error">{ev.lastError}</Notice>}
              <div className="flex flex-wrap gap-2">
                {ev.status === "failed" && <Button size="sm" onClick={() => act(`/api/webhook-events/${ev.id}/retry`, { scenario: undefined }, "Retry queued.")}>Retry</Button>}
                {ev.eventType !== "verification" && <Button size="sm" variant="secondary" onClick={() => act(`/api/webhook-events/${ev.id}/replay`, {}, "Replay created as a new event with identical bytes.")}>Replay</Button>}
                {ev.eventType !== "verification" && <Button size="sm" variant="secondary" onClick={() => act(`/api/webhook-events/${ev.id}/duplicate`, { scenario: deliveryScenario }, "Duplicate delivery queued.")}>Deliver duplicate</Button>}
              </div>
              <label className="block space-y-1 text-xs text-slate-600">
                Failure to simulate on the next delivery
                <Select value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)}>
                  <option value="none">None (real delivery)</option>
                  <option value="500">HTTP 500 (simulated)</option>
                  <option value="timeout">Timeout (simulated)</option>
                </Select>
              </label>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Signed body</span>
                  <CopyButton text={detail.data.bodyText} />
                </div>
                <JsonView value={ev.payload} maxHeight="16rem" />
              </div>
              <div>
                <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Delivery attempts</div>
                {detail.data.deliveries.length === 0 ? <p className="text-xs text-slate-500">Not delivered yet.</p> : (
                  <ul className="space-y-2">
                    {detail.data.deliveries.map((d) => (
                      <li key={d.id} className="rounded-md border border-slate-200 p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">Attempt #{d.attemptNumber}{d.simulated ? " · simulated" : ""}</span>
                          <Badge value={d.responseStatus && d.responseStatus < 300 ? "delivered" : "failed"}>{d.responseStatus ?? "no response"}</Badge>
                        </div>
                        <div className="mt-1 text-slate-500">{dateTime(d.deliveredAt)} · {ms(d.durationMs)}</div>
                        <div className="mt-1 break-all font-mono text-[11px] text-slate-600">{d.destinationUrl}</div>
                        {d.requestHeaders["X-Hub-Signature-256"] && <div className="mt-1 break-all font-mono text-[11px]">X-Hub-Signature-256: {String(d.requestHeaders["X-Hub-Signature-256"]).slice(0, 20)}…</div>}
                        {d.error && <div className="mt-1 text-rose-700">{d.error}</div>}
                        {d.responseBody && <div className="mt-1 truncate font-mono text-[11px] text-slate-500">{d.responseBody}</div>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
