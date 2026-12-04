import { useSearchParams, useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Button, Empty, ErrorText, PageHeader, Select, Spinner } from "../../components/ui";
import { ProjectProvider } from "../ProjectLayout";
import { TAB_COMPONENTS, type TabKey } from "../project/registry";
import type { Project } from "../../lib/types";

/**
 * Global pages (Conversations, API Inspector, Webhook Events, Templates, Media) are
 * project-scoped. The picker remembers the project in the query string and renders the
 * same component as the project's own tab.
 */
export function ProjectPickerPage({ title, tab }: { title: string; tab: TabKey }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const projects = useAsync(() => api.get<{ items: Project[] }>("/api/projects"), []);
  const selectedId = params.get("project") ?? projects.data?.items[0]?.id ?? "";
  const selected = projects.data?.items.find((p) => p.id === selectedId);
  const Tab = TAB_COMPONENTS[tab];

  if (projects.loading) return <Spinner />;
  if (!projects.data || projects.data.items.length === 0) {
    return (
      <div>
        <PageHeader title={title} />
        <Empty>Create a project first.</Empty>
      </div>
    );
  }
  return (
    <div>
      <PageHeader
        title={title}
        subtitle="Choose a project. This is the same view as the project's own tab."
        actions={
          <>
            <div className="w-56">
              <Select value={selectedId} onChange={(e) => setParams({ project: e.target.value })} aria-label="Project">
                {projects.data.items.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </div>
            <Button variant="secondary" onClick={() => navigate(`/projects/${selectedId}/${tab}`)}>Open in project</Button>
          </>
        }
      />
      <ErrorText error={projects.error} />
      {selected && (
        <ProjectProvider value={{ projectId: selected.id, project: selected, reload: () => void projects.reload() }}>
          <Tab />
        </ProjectProvider>
      )}
    </div>
  );
}
