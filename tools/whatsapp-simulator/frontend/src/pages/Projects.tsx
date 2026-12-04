import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAsync } from "../lib/use-async";
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Modal, PageHeader, Spinner } from "../components/ui";
import { dateTime } from "../lib/format";
import type { Project } from "../lib/types";

export default function ProjectsPage() {
  const navigate = useNavigate();
  const { data, error, loading, reload } = useAsync(() => api.get<{ items: Project[] }>("/api/projects"), []);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<unknown>(null);

  async function create(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      const r = await api.post<{ project: Project }>("/api/projects", { name, description });
      setOpen(false);
      setName("");
      setDescription("");
      navigate(`/projects/${r.project.id}/configuration`);
    } catch (err) {
      setFormError(err);
    }
  }

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Each connected application gets its own project, credentials, phone numbers, conversations and logs."
        actions={<Button onClick={() => setOpen(true)}>New project</Button>}
      />
      <ErrorText error={error} />
      {loading ? <Spinner /> : !data || data.items.length === 0 ? (
        <Card><Empty>No projects yet. Create one for each application you want to test.</Empty></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.items.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{p.name}</h3>
                <Badge value={p.status} />
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description || "No description"}</p>
              <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                <span>Profile {p.apiVersion}</span>
                <span>Created {dateTime(p.createdAt)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      <Modal
        open={open}
        title="New project"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" form="create-project">Create project</Button>
          </>
        }
      >
        <form id="create-project" onSubmit={create} className="space-y-4">
          <Field label="Name"><Input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Coffee shop bot" /></Field>
          <Field label="Description"><Input maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
          <ErrorText error={formError} />
        </form>
      </Modal>
    </div>
  );
}

