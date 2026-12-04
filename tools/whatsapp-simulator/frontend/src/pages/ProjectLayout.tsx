import { createContext, useCallback, useContext, type ReactNode } from "react";
import { NavLink, Outlet, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { useAsync } from "../lib/use-async";
import { Badge, ErrorText, PageHeader, Spinner } from "../components/ui";
import type { Project } from "../lib/types";
import { useProjectRealtime } from "../lib/realtime";

export type ProjectContext = { projectId: string; project: Project; reload: () => void };

const Ctx = createContext<ProjectContext | null>(null);

/** Gives project tabs their project, whether they are rendered in the project layout or a global page. */
export function ProjectProvider({ value, children }: { value: ProjectContext; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProject(): ProjectContext {
  const v = useContext(Ctx);
  if (!v) throw new Error("useProject must be used inside a project");
  return v;
}

export const PROJECT_TABS = [
  ["overview", "Overview"],
  ["configuration", "Configuration"],
  ["phone-numbers", "Phone Numbers"],
  ["conversations", "Conversations"],
  ["api-logs", "API Logs"],
  ["webhooks", "Webhooks"],
  ["templates", "Templates"],
  ["media", "Media"],
] as const;

export default function ProjectLayout() {
  const { id = "" } = useParams();
  const { data, error, loading, reload } = useAsync(() => api.get<{ project: Project }>(`/api/projects/${id}`).then((r) => r.project), [id]);
  const onChange = useCallback(() => void reload(), [reload]);
  useProjectRealtime(id, onChange);

  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorText error={error ?? new Error("Project not found")} />;
  const project = data;

  return (
    <div>
      <PageHeader
        title={project.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Badge value={project.status} />
            <span>Profile {project.apiVersion}</span>
            {project.webhookVerifiedAt ? <Badge value="approved">Webhook verified</Badge> : <Badge value="pending">Webhook not verified</Badge>}
          </span>
        }
      />
      <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Project">
        {PROJECT_TABS.map(([path, label]) => (
          <NavLink
            key={path}
            to={`/projects/${id}/${path}`}
            className={({ isActive }) =>
              `whitespace-nowrap border-b-2 px-3 py-2 text-sm ${isActive ? "border-emerald-600 font-medium text-emerald-800" : "border-transparent text-slate-600 hover:text-slate-900"}`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <ProjectProvider value={{ projectId: id, project, reload }}>
        <Outlet />
      </ProjectProvider>
    </div>
  );
}
