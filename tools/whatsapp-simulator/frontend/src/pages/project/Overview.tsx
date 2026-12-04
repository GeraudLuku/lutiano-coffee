import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Card, CopyButton, ErrorText, Spinner } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import { dateTime } from "../../lib/format";
import { Link } from "react-router-dom";

type Overview = {
  counts: { phones: number; conversations: number; messages: number; events: number };
  apiBaseUrl: string;
  credentials: { accessToken: string; appSecret: string; verifyToken: string };
};

export default function OverviewTab() {
  const { projectId, project } = useProject();
  const { data, error, loading } = useAsync(() => api.get<Overview>(`/api/projects/${projectId}`), [projectId]);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorText error={error} />;
  const base = data.apiBaseUrl;
  const curl = `curl -X POST "${base}/${project.apiVersion}/<PHONE_NUMBER_ID>/messages" \\\n  -H "Authorization: Bearer <ACCESS_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"messaging_product":"whatsapp","to":"15551234567","type":"text","text":{"body":"Hello"}}'`;
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Card title="Quick start">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>Set the API base URL in your application: <code className="rounded bg-slate-100 px-1 font-mono text-xs">{base}</code></li>
            <li>Use the simulated access token from <Link className="text-emerald-700 hover:underline" to={`/projects/${projectId}/configuration`}>Configuration</Link>.</li>
            <li>Add a simulated business phone number and use its phone number ID in requests.</li>
            <li>Configure your webhook URL, test the connection, then open a conversation to act as a customer.</li>
          </ol>
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Example request</span>
              <CopyButton text={curl} />
            </div>
            <pre className="scroll-thin overflow-auto rounded-md bg-slate-900 p-3 font-mono text-xs text-slate-100">{curl}</pre>
          </div>
        </Card>
        <Card title="Description">
          <p className="text-sm text-slate-700">{project.description || "No description."}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <dt className="text-slate-500">Created</dt><dd>{dateTime(project.createdAt)}</dd>
            <dt className="text-slate-500">Updated</dt><dd>{dateTime(project.updatedAt)}</dd>
            <dt className="text-slate-500">Simulated WABA ID</dt><dd className="font-mono text-xs">{project.wabaId}</dd>
          </dl>
        </Card>
      </div>
      <div className="space-y-6">
        <Card title="Activity">
          <dl className="space-y-3 text-sm">
            {([["Phone numbers", data.counts.phones], ["Conversations", data.counts.conversations], ["Messages", data.counts.messages], ["Webhook events", data.counts.events]] as const).map(([label, n]) => (
              <div key={label} className="flex justify-between"><dt className="text-slate-500">{label}</dt><dd className="font-semibold tabular-nums">{n}</dd></div>
            ))}
          </dl>
        </Card>
        <Card title="Webhook">
          <p className="break-all font-mono text-xs text-slate-700">{project.webhookUrl ?? "Not configured"}</p>
          <p className="mt-2 text-sm text-slate-600">{project.webhookVerifiedAt ? `Verified ${dateTime(project.webhookVerifiedAt)}` : "Not verified yet"}</p>
        </Card>
      </div>
    </div>
  );
}
