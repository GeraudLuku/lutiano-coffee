import { useState } from "react";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Badge, Button, Card, Empty, ErrorText, Input, JsonView, Pager, Select, Spinner } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import { dateTime, ms } from "../../lib/format";
import { useProjectRealtime } from "../../lib/realtime";
import type { ApiLogRow, Paged } from "../../lib/types";

type LogDetail = {
  id: string;
  method: string;
  path: string;
  requestHeaders: Record<string, unknown>;
  requestBody: unknown;
  responseStatus: number;
  responseBody: unknown;
  errorCode: number | null;
  durationMs: number;
  createdAt: string;
};

/** API inspector: each Graph API request with its response, filters and the request/response detail. */
export default function ApiLogsTab() {
  const { projectId } = useProject();
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const qs = new URLSearchParams({ page: String(page), pageSize: "50" });
  if (method) qs.set("method", method);
  if (status) qs.set("status", status);
  if (q) qs.set("q", q);
  const list = useAsync(() => api.get<Paged<ApiLogRow>>(`/api/projects/${projectId}/api-logs?${qs}`), [projectId, method, status, q, page]);
  const detail = useAsync(async () => (selected ? (await api.get<{ log: LogDetail }>(`/api/api-logs/${selected}`)).log : null), [selected]);
  useProjectRealtime(projectId, () => { void list.reload(); });

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_28rem]">
      <Card title="Requests" actions={<span className="text-xs text-slate-500">{list.data?.total ?? 0} total</span>}>
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          <Select value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} aria-label="Method">
            <option value="">All methods</option>
            {["GET", "POST"].map((m) => <option key={m}>{m}</option>)}
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status">
            <option value="">Any status</option>
            {["200", "400", "401", "403", "404", "500"].map((s) => <option key={s}>{s}</option>)}
          </Select>
          <div className="md:col-span-2"><Input placeholder="Search path, request or response (e.g. a wamid)" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" /></div>
        </div>
        <ErrorText error={list.error} />
        {list.loading ? <Spinner /> : !list.data || list.data.items.length === 0 ? <Empty>No API requests match. Send a request to the simulator's Graph endpoint to see it here.</Empty> : (
          <>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="py-2">Time</th><th>Request</th><th>Status</th><th>Duration</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.data.items.map((r) => (
                  <tr key={r.id} onClick={() => setSelected(r.id)} className={`cursor-pointer hover:bg-slate-50 ${selected === r.id ? "bg-emerald-50" : ""}`}>
                    <td className="py-2 text-xs text-slate-500">{dateTime(r.createdAt)}</td>
                    <td className="font-mono text-xs">{r.method} {r.path}</td>
                    <td><Badge value={r.responseStatus < 300 ? "active" : "failed"}>{r.responseStatus}{r.errorCode ? ` · ${r.errorCode}` : ""}</Badge></td>
                    <td className="text-xs">{ms(r.durationMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4"><Pager page={list.data.page} totalPages={list.data.totalPages} onChange={setPage} /></div>
          </>
        )}
      </Card>
      <Card title="Request detail" className="self-start">
        {!selected && <Empty>Select a request to see its headers, body and response.</Empty>}
        {detail.data && (
          <div className="space-y-4">
            <div className="font-mono text-sm">{detail.data.method} {detail.data.path}</div>
            <div className="text-xs text-slate-500">{dateTime(detail.data.createdAt)} · {ms(detail.data.durationMs)}</div>
            <div><div className="mb-1 text-xs font-medium uppercase text-slate-500">Request headers (masked)</div><JsonView value={detail.data.requestHeaders} maxHeight="10rem" /></div>
            <div><div className="mb-1 text-xs font-medium uppercase text-slate-500">Request body</div><JsonView value={detail.data.requestBody} maxHeight="14rem" /></div>
            <div><div className="mb-1 text-xs font-medium uppercase text-slate-500">Response {detail.data.responseStatus}</div><JsonView value={detail.data.responseBody} maxHeight="14rem" /></div>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
