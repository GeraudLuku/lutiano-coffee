import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAsync } from "../lib/use-async";
import { Badge, Card, Empty, ErrorText, PageHeader, Spinner } from "../components/ui";
import { dateTime } from "../lib/format";

type Dashboard = {
  totals: Record<string, number>;
  recentApi: { id: string; projectId: string; method: string; path: string; responseStatus: number; createdAt: string }[];
  recentEvents: { id: string; projectId: string; eventType: string; status: string; createdAt: string }[];
};

const TILES: [string, string][] = [
  ["projects", "Projects"],
  ["phoneNumbers", "Simulated numbers"],
  ["conversations", "Conversations"],
  ["messages", "Messages"],
  ["webhookDelivered", "Webhooks delivered"],
  ["webhookFailed", "Webhooks failed"],
  ["apiRequests", "API requests"],
];

export default function DashboardPage() {
  const { data, error, loading } = useAsync(() => api.get<Dashboard>("/api/dashboard"), []);
  if (loading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Everything the simulator has seen, across your projects." />
      <ErrorText error={error} />
      {data && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 xl:grid-cols-7">
            {TILES.map(([key, label]) => (
              <div key={key} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
                <div className="mt-2 text-2xl font-semibold tabular-nums">{data.totals[key] ?? 0}</div>
              </div>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Recent API requests" actions={<Link to="/api-inspector" className="text-xs text-emerald-700 hover:underline">Open inspector</Link>}>
              {data.recentApi.length === 0 ? <Empty>No API requests yet. Point an application at the simulator to see them here.</Empty> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {data.recentApi.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="truncate font-mono text-xs">{r.method} {r.path}</span>
                      <span className="flex items-center gap-2">
                        <Badge>{String(r.responseStatus)}</Badge>
                        <span className="text-xs text-slate-500">{dateTime(r.createdAt)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Recent webhook events" actions={<Link to="/webhook-events" className="text-xs text-emerald-700 hover:underline">Open events</Link>}>
              {data.recentEvents.length === 0 ? <Empty>No webhook events yet. Send a simulated customer message to create one.</Empty> : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {data.recentEvents.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                      <span className="font-mono text-xs">{e.eventType}</span>
                      <span className="flex items-center gap-2">
                        <Badge value={e.status} />
                        <span className="text-xs text-slate-500">{dateTime(e.createdAt)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
