import { Card, PageHeader, CopyButton, Notice } from "../components/ui";
import { useAuth } from "../lib/auth";

/** Account and environment information. The administrator is the only account in V1. */
export default function SettingsPage() {
  const { user } = useAuth();
  const origin = window.location.origin;
  return (
    <div>
      <PageHeader title="Settings" subtitle="Account, environment and security notes." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Account">
          <dl className="grid grid-cols-[8rem_1fr] gap-3 text-sm">
            <dt className="text-slate-500">Email</dt><dd>{user?.email}</dd>
            <dt className="text-slate-500">Role</dt><dd className="capitalize">{user?.role}</dd>
          </dl>
        </Card>
        <Card title="Environment">
          <dl className="grid grid-cols-[8rem_1fr] items-center gap-3 text-sm">
            <dt className="text-slate-500">Simulator URL</dt>
            <dd className="flex items-center gap-2 font-mono text-xs">{origin} <CopyButton text={origin} /></dd>
            <dt className="text-slate-500">Graph API profile</dt><dd className="font-mono text-xs">v21.0 (pinned)</dd>
            <dt className="text-slate-500">Database</dt><dd>PostgreSQL</dd>
          </dl>
        </Card>
        <Card title="Security notes" className="lg:col-span-2">
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
            <li>Project secrets are encrypted at rest with AES-256-GCM and are shown masked. Revealing or rotating them is audited.</li>
            <li>Webhook destinations must use HTTPS. Loopback and private addresses are blocked unless local development is enabled.</li>
            <li>Management sessions use an HTTP-only, strict same-site cookie. Graph API calls authenticate with the project's simulated access token.</li>
            <li>Simulated approvals, statuses and deliveries never reach WhatsApp or Meta.</li>
          </ul>
          <div className="mt-4"><Notice tone="info">V1 has one administrator. Project-level roles are planned; the data model already scopes every record to a project.</Notice></div>
        </Card>
      </div>
    </div>
  );
}
