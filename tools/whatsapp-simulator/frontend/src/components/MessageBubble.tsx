import { mediaUrl } from "../lib/api";
import { timeOnly } from "../lib/format";
import type { Message } from "../lib/types";

export function messageText(m: Message): string {
  const p = m.payload ?? {};
  if (m.direction === "outbound") {
    switch (m.type) {
      case "text": return p.text?.body ?? "";
      case "image": return p.image?.caption ?? "Image";
      case "interactive": return p.interactive?.body?.text ?? "Interactive message";
      case "template": return `Template: ${p.template?.name ?? ""}`;
    }
  }
  switch (m.type) {
    case "text": return p.text?.body ?? "";
    case "image": return p.image?.caption ?? "Image";
    case "interactive": return p.interactive?.button_reply?.title ?? p.interactive?.list_reply?.title ?? "Selection";
  }
  return m.type;
}

const TICKS: Record<string, string> = { accepted: "•", sent: "✓", delivered: "✓✓", read: "✓✓", failed: "!" };

/** One chat bubble. Outbound messages with buttons or lists let the simulated customer answer them. */
export function MessageBubble({
  message,
  projectId,
  selected,
  onSelect,
  onButton,
  onRow,
}: {
  message: Message;
  projectId: string;
  selected: boolean;
  onSelect: () => void;
  onButton?: (buttonId: string) => void;
  onRow?: (rowId: string) => void;
}) {
  const out = message.direction === "outbound";
  const p = message.payload ?? {};
  const buttons: { id: string; title: string }[] = out && message.type === "interactive" && p.interactive?.type === "button"
    ? (p.interactive.action?.buttons ?? []).map((b: any) => ({ id: b.reply.id, title: b.reply.title }))
    : [];
  const rows: { id: string; title: string; description?: string }[] = out && message.type === "interactive" && p.interactive?.type === "list"
    ? (p.interactive.action?.sections ?? []).flatMap((s: any) => s.rows ?? [])
    : [];
  const imageId: string | undefined = message.type === "image" ? p.image?.id : undefined;
  const imageLink: string | undefined = message.type === "image" ? p.image?.link : undefined;

  return (
    <div className={`flex ${out ? "justify-end" : "justify-start"}`}>
      <button
        type="button"
        onClick={onSelect}
        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-left text-sm shadow-sm ring-1 ${out ? "bg-emerald-100 ring-emerald-200" : "bg-white ring-slate-200"} ${selected ? "outline outline-2 outline-emerald-500" : ""}`}
        aria-label={`${out ? "Business" : "Customer"} ${message.type} message`}
      >
        <div className="mb-1 flex items-center gap-2 text-[10px] font-medium uppercase tracking-wide text-slate-500">
          <span>{out ? "Business" : "Customer"}</span>
          <span>{message.type}</span>
        </div>
        {imageId && <img src={mediaUrl(projectId, imageId)} alt="Media" className="mb-2 max-h-56 rounded-lg object-cover" />}
        {imageLink && <div className="mb-1 break-all font-mono text-xs text-slate-600">{imageLink}</div>}
        <div className="whitespace-pre-wrap break-words text-slate-900">{messageText(message)}</div>
        {message.type === "template" && (
          <div className="mt-1 text-xs text-slate-500">{(p.template?.components ?? []).flatMap((c: any) => c.parameters ?? []).map((x: any) => x.text).join(" · ")}</div>
        )}
        {buttons.length > 0 && (
          <div className="mt-2 flex flex-col gap-1">
            {buttons.map((b) => (
              <span
                key={b.id}
                role={onButton ? "button" : undefined}
                onClick={(e) => { if (onButton) { e.stopPropagation(); onButton(b.id); } }}
                className={`rounded-md bg-white py-1.5 text-center text-sm font-medium text-sky-700 ring-1 ring-slate-200 ${onButton ? "cursor-pointer hover:bg-sky-50" : ""}`}
              >
                {b.title}
              </span>
            ))}
          </div>
        )}
        {rows.length > 0 && (
          <div className="mt-2">
            <span className="block rounded-md bg-white py-1.5 text-center text-sm font-medium text-sky-700 ring-1 ring-slate-200">{p.interactive.action?.button ?? "Menu"}</span>
            {onRow && (
              <div className="mt-1 max-h-40 space-y-1 overflow-auto rounded-md bg-white p-1 ring-1 ring-slate-200">
                {rows.map((r) => (
                  <button key={r.id} type="button" onClick={(e) => { e.stopPropagation(); onRow(r.id); }} className="block w-full rounded px-2 py-1 text-left text-sm hover:bg-sky-50">
                    <span className="font-medium">{r.title}</span>
                    {r.description && <span className="block text-xs text-slate-500">{r.description}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-slate-500">
          <span>{timeOnly(message.createdAt)}</span>
          {out && <span className={message.status === "failed" ? "font-semibold text-rose-600" : message.status === "read" ? "text-sky-600" : ""}>{TICKS[message.status] ?? message.status}</span>}
        </div>
      </button>
    </div>
  );
}
