import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api, upload } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Button, Card, Empty, ErrorText, Field, Input, Modal, Notice, Select, Spinner, Badge } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import { MessageBubble, messageText } from "../../components/MessageBubble";
import { JsonView } from "../../components/ui";
import { dateTime, timeOnly } from "../../lib/format";
import { useProjectRealtime } from "../../lib/realtime";
import type { Contact, Conversation, Message, PhoneNumber, WebhookEvent, ApiLogRow, MediaItem, Paged } from "../../lib/types";

/**
 * Conversation simulator: contacts on the left, the chat in the middle, and the
 * selected message's payload, webhook and API details on the right.
 */
export default function ConversationsTab() {
  const { projectId } = useProject();
  const [search, setSearch] = useState("");
  const [selectedConv, setSelectedConv] = useState<string | null>(null);
  const [selectedMsg, setSelectedMsg] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const convs = useAsync(() => api.get<{ items: Conversation[] }>(`/api/projects/${projectId}/conversations${search ? `?search=${encodeURIComponent(search)}` : ""}`), [projectId, search]);
  const phones = useAsync(() => api.get<{ items: PhoneNumber[] }>(`/api/projects/${projectId}/phone-numbers`), [projectId]);
  useProjectRealtime(projectId, () => { void convs.reload(); });

  useEffect(() => {
    if (!selectedConv && convs.data?.items[0]) setSelectedConv(convs.data.items[0].id);
  }, [convs.data, selectedConv]);

  const current = convs.data?.items.find((c) => c.id === selectedConv) ?? null;

  return (
    <div className="grid grid-cols-1 gap-4 xl:h-[calc(100vh-15rem)] xl:min-h-[32rem] xl:grid-cols-[18rem_1fr_22rem]">
      <Card
        className="flex h-80 min-h-0 flex-col xl:h-auto"
        title="Contacts"
        actions={<Button size="sm" onClick={() => setNewOpen(true)} disabled={!phones.data?.items.length}>New</Button>}
      >
        <div className="-mt-1 mb-3"><Input placeholder="Search name or number" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search conversations" /></div>
        <div className="scroll-thin -mx-2 min-h-0 flex-1 space-y-1 overflow-auto">
          {convs.loading && <Spinner />}
          {convs.data?.items.length === 0 && <Empty>No conversations. Create a contact to start one.</Empty>}
          {convs.data?.items.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { setSelectedConv(c.id); setSelectedMsg(null); }}
              className={`w-full rounded-lg px-3 py-2 text-left ${c.id === selectedConv ? "bg-emerald-50 ring-1 ring-emerald-200" : "hover:bg-slate-50"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{c.contactName || c.waId}</span>
                <span className="shrink-0 text-[10px] text-slate-400">{timeOnly(c.updatedAt)}</span>
              </div>
              <div className="truncate text-xs text-slate-500">{c.waId} · {c.phoneDisplayName}</div>
            </button>
          ))}
        </div>
      </Card>

      {current ? (
        <ChatPanel key={current.id} conv={current} phones={phones.data?.items ?? []} selectedMsg={selectedMsg} onSelect={setSelectedMsg} onChanged={() => void convs.reload()} />
      ) : (
        <Card><Empty>Select a conversation or start one with a new contact.</Empty></Card>
      )}

      <Inspector projectId={projectId} conv={current} selectedMsg={selectedMsg} />

      <NewContactModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        projectId={projectId}
        phones={phones.data?.items ?? []}
        onCreated={(convId) => { setNewOpen(false); setSelectedConv(convId); void convs.reload(); }}
      />
    </div>
  );
}

function NewContactModal({ open, onClose, projectId, phones, onCreated }: { open: boolean; onClose: () => void; projectId: string; phones: PhoneNumber[]; onCreated: (convId: string) => void }) {
  const [waId, setWaId] = useState("");
  const [name, setName] = useState("");
  const [phoneId, setPhoneId] = useState("");
  const [error, setError] = useState<unknown>(null);
  const phone = phoneId || phones[0]?.id || "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const { contact } = await api.post<{ contact: Contact }>(`/api/projects/${projectId}/contacts`, { waId, displayName: name });
      const { conversation } = await api.post<{ conversation: Conversation }>(`/api/projects/${projectId}/conversations`, { phoneNumberId: phone, contactId: contact.id });
      setWaId("");
      setName("");
      onCreated(conversation.id);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <Modal open={open} title="New customer conversation" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="new-contact">Start conversation</Button></>}>
      <form id="new-contact" onSubmit={submit} className="space-y-4">
        <Field label="Customer WhatsApp number" hint="Digits with country code, no plus sign."><Input required pattern="\d{7,15}" value={waId} onChange={(e) => setWaId(e.target.value)} placeholder="15551234567" /></Field>
        <Field label="Customer name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ada" /></Field>
        <Field label="Business number">
          <Select value={phone} onChange={(e) => setPhoneId(e.target.value)}>
            {phones.map((p) => <option key={p.id} value={p.id}>{p.displayName} ({p.displayNumber})</option>)}
          </Select>
        </Field>
        <ErrorText error={error} />
      </form>
    </Modal>
  );
}

function ChatPanel({ conv, phones, selectedMsg, onSelect, onChanged }: { conv: Conversation; phones: PhoneNumber[]; selectedMsg: string | null; onSelect: (id: string | null) => void; onChanged: () => void }) {
  const { projectId, project } = useProject();
  const msgs = useAsync(() => api.get<{ items: Message[] }>(`/api/conversations/${conv.id}/messages?limit=500`), [conv.id]);
  const [text, setText] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  useProjectRealtime(projectId, () => { void msgs.reload(); });

  const windowHours = project.settings.sessionWindowHours;
  const open = useMemo(() => {
    if (!conv.lastInboundAt) return false;
    const simNow = Date.now() + project.clockOffsetMs;
    return simNow - new Date(conv.lastInboundAt).getTime() <= windowHours * 3600_000;
  }, [conv.lastInboundAt, project.clockOffsetMs, windowHours]);
  const businessPhone = phones.find((p) => p.id === conv.phoneNumberId);

  async function customerAction(body: unknown) {
    setError(null);
    try {
      await api.post(`/api/conversations/${conv.id}/customer-messages`, body);
      void msgs.reload();
      onChanged();
    } catch (err) {
      setError(err);
    }
  }

  async function sendText(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const body = text;
    setText("");
    await customerAction({ type: "text", body });
  }

  async function attach(file: File) {
    setBusy(true);
    setError(null);
    try {
      const m = await upload<{ media: MediaItem }>(`/api/projects/${projectId}/media`, file);
      await api.post(`/api/conversations/${conv.id}/customer-messages`, { type: "image", mediaId: m.media.mediaId });
      void msgs.reload();
      onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    setConfirmReset(false);
    try {
      await api.post(`/api/conversations/${conv.id}/reset`, { confirm: true });
      onSelect(null);
      void msgs.reload();
      onChanged();
    } catch (err) {
      setError(err);
    }
  }

  const items = msgs.data?.items ?? [];

  return (
    <Card
      className="flex h-[36rem] min-h-0 flex-col xl:h-auto"
      title={
        <span className="flex items-center gap-2">
          {conv.contactName || conv.waId}
          <span className="text-xs font-normal text-slate-500">{conv.waId} · {businessPhone?.displayName ?? conv.phoneDisplayName}</span>
        </span>
      }
      actions={
        <>
          <Badge value={open ? "approved" : "rejected"}>{open ? "Window open" : "Window closed"}</Badge>
          <Button variant="secondary" size="sm" onClick={() => setConfirmReset(true)}>Reset chat</Button>
        </>
      }
    >
      {!open && <div className="mb-3"><Notice tone="warn">The customer-service window is closed. Free-form replies are refused (131047). Send an approved template, or have the customer write again.</Notice></div>}
      <div className="scroll-thin min-h-0 flex-1 space-y-3 overflow-auto rounded-lg bg-[#e5ddd5]/30 p-4">
        {msgs.loading && <Spinner />}
        {!msgs.loading && items.length === 0 && <Empty>No messages yet. Send a customer message, or wait for your application to reply.</Empty>}
        {items.map((m) => (
          <MessageBubble
            key={m.id}
            message={m}
            projectId={projectId}
            selected={selectedMsg === m.id}
            onSelect={() => onSelect(m.id)}
            onButton={m.direction === "outbound" && m.type === "interactive" ? (buttonId) => customerAction({ type: "button_reply", replyToWamid: m.wamid, buttonId }) : undefined}
            onRow={m.direction === "outbound" && m.type === "interactive" ? (rowId) => customerAction({ type: "list_reply", replyToWamid: m.wamid, rowId }) : undefined}
          />
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <ErrorText error={error} />
        <form onSubmit={sendText} className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center rounded-md px-2 py-2 text-sm text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50" title="Send an image as the customer">
            {busy ? "Uploading…" : "Image"}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void attach(f); e.currentTarget.value = ""; }} />
          </label>
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type as the customer…" aria-label="Customer message" maxLength={4096} />
          <Button type="submit" disabled={!text.trim()}>Send</Button>
        </form>
      </div>
      <Modal
        open={confirmReset}
        title="Reset this chat?"
        onClose={() => setConfirmReset(false)}
        footer={<><Button variant="secondary" onClick={() => setConfirmReset(false)}>Cancel</Button><Button variant="danger" onClick={reset}>Reset chat</Button></>}
      >
        <p className="text-sm text-slate-700">The chat view clears and the 24-hour window closes. API logs and webhook history are kept.</p>
      </Modal>
    </Card>
  );
}

function Inspector({ projectId, conv, selectedMsg }: { projectId: string; conv: Conversation | null; selectedMsg: string | null }) {
  const msg = useAsync(async () => (selectedMsg ? (await api.get<{ message: Message }>(`/api/messages/${selectedMsg}`)).message : null), [selectedMsg]);
  const events = useAsync(async () => (selectedMsg && msg.data ? (await api.get<Paged<WebhookEvent>>(`/api/projects/${projectId}/webhook-events?q=${encodeURIComponent(msg.data.wamid)}`)).items : []), [selectedMsg, msg.data?.wamid]);
  const logs = useAsync(async () => (selectedMsg && msg.data ? (await api.get<Paged<ApiLogRow>>(`/api/projects/${projectId}/api-logs?q=${encodeURIComponent(msg.data.wamid)}`)).items : []), [selectedMsg, msg.data?.wamid]);
  useProjectRealtime(projectId, () => { void events.reload(); void logs.reload(); void msg.reload(); });

  return (
    <Card className="flex h-[28rem] min-h-0 flex-col overflow-hidden xl:h-auto" title="Inspector">
      <div className="scroll-thin min-h-0 flex-1 space-y-5 overflow-auto">
        {!selectedMsg && <Empty>{conv ? "Select a message to inspect its payload, webhook events and API calls." : "Nothing selected."}</Empty>}
        {msg.data && (
          <>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <dt className="text-slate-500">Direction</dt><dd>{msg.data.direction}</dd>
              <dt className="text-slate-500">Type</dt><dd>{msg.data.type}</dd>
              <dt className="text-slate-500">Status</dt><dd><Badge value={msg.data.status} /></dd>
              <dt className="text-slate-500">Created</dt><dd>{dateTime(msg.data.createdAt)}</dd>
              <dt className="text-slate-500">WAMID</dt><dd className="break-all font-mono">{msg.data.wamid}</dd>
            </dl>
            <p className="text-sm">{messageText(msg.data)}</p>
            {msg.data.direction === "outbound" && <SetStatus message={msg.data} onDone={() => { void msg.reload(); }} />}
            {msg.data.error && <Notice tone="error">{msg.data.error.errors?.[0]?.message ?? "Failed"}</Notice>}
            <div>
              <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Payload</div>
              <JsonView value={msg.data.payload} maxHeight="14rem" />
            </div>
            <div>
              <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Webhook events</div>
              {(events.data ?? []).length === 0 ? <p className="text-xs text-slate-500">None for this message.</p> : (
                <ul className="space-y-1 text-xs">
                  {(events.data ?? []).map((e) => <li key={e.id} className="flex justify-between"><span>{e.eventType}</span><Badge value={e.status} /></li>)}
                </ul>
              )}
            </div>
            <div>
              <div className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">API calls</div>
              {(logs.data ?? []).length === 0 ? <p className="text-xs text-slate-500">Customer messages are not API calls.</p> : (
                <ul className="space-y-1 text-xs">
                  {(logs.data ?? []).map((l) => <li key={l.id} className="flex justify-between font-mono"><span>{l.method} {l.responseStatus}</span><span>{l.durationMs} ms</span></li>)}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

function SetStatus({ message, onDone }: { message: Message; onDone: () => void }) {
  const [error, setError] = useState<unknown>(null);
  async function set(status: string, override = false) {
    setError(null);
    try {
      await api.post(`/api/messages/${message.id}/status`, { status, override });
      onDone();
    } catch (err) {
      setError(err);
    }
  }
  const next = { accepted: ["sent", "failed"], sent: ["delivered", "read", "failed"], delivered: ["read", "failed"], read: [], failed: [] } as Record<string, string[]>;
  const options = next[message.status] ?? [];
  return (
    <div className="space-y-2">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Simulated status</div>
      <div className="flex flex-wrap gap-2">
        {options.length === 0 && <span className="text-xs text-slate-500">No further transitions.</span>}
        {options.map((s) => <Button key={s} size="sm" variant={s === "failed" ? "danger" : "secondary"} onClick={() => set(s)}>Mark {s}</Button>)}
      </div>
      <p className="text-[11px] text-slate-500">Simulated status only. It is not Meta delivery information.</p>
      <ErrorText error={error} />
    </div>
  );
}
