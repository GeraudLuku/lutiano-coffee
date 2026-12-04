import { useState, type FormEvent } from "react";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Notice, Select, Spinner, TextArea } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import type { Template } from "../../lib/types";

/** Simulated templates. Approval states are simulated and never represent Meta approval. */
export default function TemplatesTab() {
  const { projectId } = useProject();
  const { data, error, loading, reload } = useAsync(() => api.get<{ items: Template[] }>(`/api/projects/${projectId}/templates`), [projectId]);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("en_US");
  const [category, setCategory] = useState("UTILITY");
  const [body, setBody] = useState("Hi {{1}}, your order {{2}} is ready.");
  const [status, setStatus] = useState("approved");
  const [formError, setFormError] = useState<unknown>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      await api.post(`/api/projects/${projectId}/templates`, { name, language, category, status, components: [{ type: "BODY", text: body }] });
      setName("");
      void reload();
    } catch (err) {
      setFormError(err);
    }
  }

  async function setTemplateStatus(t: Template, next: Template["status"]) {
    setFormError(null);
    try {
      await api.patch(`/api/templates/${t.id}`, { status: next });
      void reload();
    } catch (err) {
      setFormError(err);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
      <Card title="Templates" actions={<span className="text-xs text-slate-500">Simulated approval only</span>}>
        <Notice tone="warn">Template approval here is simulated. An approved template is accepted by the simulator, but it does not mean Meta approved it.</Notice>
        <div className="mt-4">
          <ErrorText error={error} />
          {loading ? <Spinner /> : !data || data.items.length === 0 ? <Empty>No templates yet.</Empty> : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="py-2">Name</th><th>Language</th><th>Category</th><th>Body</th><th>Status</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((t) => (
                  <tr key={t.id} className="align-top">
                    <td className="py-3 font-mono text-xs">{t.name}</td>
                    <td>{t.language}</td>
                    <td className="text-xs">{t.category}</td>
                    <td className="max-w-xs text-xs text-slate-600">{(t.components.find((c: any) => c.type === "BODY")?.text as string) ?? ""}</td>
                    <td><Badge value={t.status} /></td>
                    <td className="space-x-1 whitespace-nowrap text-right">
                      {(["approved", "pending", "rejected", "paused"] as const).filter((s) => s !== t.status).map((s) => (
                        <Button key={s} size="sm" variant="ghost" onClick={() => setTemplateStatus(t, s)}>{s}</Button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
      <Card title="New template">
        <form onSubmit={create} className="space-y-4">
          <Field label="Name" hint="Lowercase letters, digits, underscores."><Input required pattern="[a-z0-9_]+" value={name} onChange={(e) => setName(e.target.value)} placeholder="order_update" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Language"><Input required pattern="[a-z]{2}(_[A-Z]{2})?" value={language} onChange={(e) => setLanguage(e.target.value)} /></Field>
            <Field label="Category"><Select value={category} onChange={(e) => setCategory(e.target.value)}><option>UTILITY</option><option>MARKETING</option><option>AUTHENTICATION</option></Select></Field>
          </div>
          <Field label="Body" hint="Use {{1}}, {{2}} for parameters."><TextArea rows={3} required value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <Field label="Simulated status"><Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="approved">approved</option><option value="pending">pending</option><option value="rejected">rejected</option><option value="paused">paused</option></Select></Field>
          <ErrorText error={formError} />
          <Button type="submit" className="w-full">Create template</Button>
        </form>
      </Card>
    </div>
  );
}
