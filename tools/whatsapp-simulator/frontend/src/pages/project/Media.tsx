import { useState } from "react";
import { upload, api, mediaUrl } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Button, Card, Empty, ErrorText, Spinner } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import { bytes, dateTime } from "../../lib/format";
import type { MediaItem } from "../../lib/types";

/** Media store for image messages. Uploads return simulated media IDs usable in Graph API calls. */
export default function MediaTab() {
  const { projectId } = useProject();
  const { data, error, loading, reload } = useAsync(() => api.get<{ items: MediaItem[] }>(`/api/projects/${projectId}/media`), [projectId]);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<unknown>(null);

  async function onFile(file: File) {
    setBusy(true);
    setUploadError(null);
    try {
      await upload(`/api/projects/${projectId}/media`, file);
      void reload();
    } catch (err) {
      setUploadError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="Media"
      actions={
        <label className="inline-flex cursor-pointer">
          <span className="inline-flex items-center rounded-md bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700">{busy ? "Uploading…" : "Upload image"}</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); e.currentTarget.value = ""; }} />
        </label>
      }
    >
      <p className="mb-4 text-sm text-slate-600">PNG, JPEG or WebP up to 16 MB. Applications upload with <code className="font-mono text-xs">POST /{"{version}"}/{"{phone-number-id}"}/media</code>.</p>
      <ErrorText error={error ?? uploadError} />
      {loading ? <Spinner /> : !data || data.items.length === 0 ? <Empty>No media uploaded yet.</Empty> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.items.map((m) => (
            <div key={m.id} className="overflow-hidden rounded-lg border border-slate-200">
              <img src={mediaUrl(projectId, m.mediaId)} alt={m.originalFilename} className="h-36 w-full object-cover bg-slate-100" />
              <div className="space-y-1 p-3 text-xs">
                <div className="truncate font-medium">{m.originalFilename || "image"}</div>
                <div className="font-mono text-slate-600">ID {m.mediaId}</div>
                <div className="text-slate-500">{m.mimeType} · {bytes(m.fileSize)} · {dateTime(m.createdAt)}</div>
                <Button variant="ghost" size="sm" onClick={() => navigator.clipboard?.writeText(m.mediaId)}>Copy ID</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
