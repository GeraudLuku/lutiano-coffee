import { useState, type FormEvent } from "react";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/use-async";
import { Badge, Button, Card, Empty, ErrorText, Field, Input, Modal, Spinner } from "../../components/ui";
import { useProject } from "../ProjectLayout";
import type { PhoneNumber } from "../../lib/types";
import { CopyButton } from "../../components/ui";

export default function PhoneNumbersTab() {
  const { projectId } = useProject();
  const { data, error, loading, reload } = useAsync(() => api.get<{ items: PhoneNumber[] }>(`/api/projects/${projectId}/phone-numbers`), [projectId]);
  const [open, setOpen] = useState(false);
  const [displayNumber, setDisplayNumber] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [formError, setFormError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      await api.post(`/api/projects/${projectId}/phone-numbers`, { displayNumber, displayName });
      setOpen(false);
      setDisplayNumber("");
      setDisplayName("");
      void reload();
    } catch (err) {
      setFormError(err);
    }
  }

  async function toggle(p: PhoneNumber) {
    setActionError(null);
    try {
      await api.patch(`/api/phone-numbers/${p.id}`, { status: p.status === "active" ? "disabled" : "active" });
      void reload();
    } catch (err) {
      setActionError(err);
    }
  }

  async function remove(p: PhoneNumber) {
    if (!window.confirm(`Delete simulated number ${p.displayNumber}? Its conversations and messages stay in the logs.`)) return;
    try {
      await api.delete(`/api/phone-numbers/${p.id}`);
      void reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <Card
      title="Simulated business phone numbers"
      actions={<Button onClick={() => setOpen(true)}>Add number</Button>}
    >
      <p className="mb-4 text-sm text-slate-600">
        Applications address a number by its <strong>phone number ID</strong>. Disabled numbers are refused by the Graph API.
      </p>
      <ErrorText error={error ?? actionError} />
      {loading ? <Spinner /> : !data || data.items.length === 0 ? <Empty>No simulated numbers yet.</Empty> : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="py-2">Name</th><th>Display number</th><th>Phone number ID</th><th>Status</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.items.map((p) => (
              <tr key={p.id}>
                <td className="py-3 font-medium">{p.displayName}</td>
                <td>{p.displayNumber}</td>
                <td>
                  <span className="inline-flex items-center gap-2 font-mono text-xs">
                    {p.phoneNumberId} <CopyButton text={p.phoneNumberId} label="Copy" />
                  </span>
                </td>
                <td><Badge value={p.status} /></td>
                <td className="space-x-2 text-right">
                  <Button variant="secondary" size="sm" onClick={() => toggle(p)}>{p.status === "active" ? "Disable" : "Enable"}</Button>
                  <Button variant="ghost" size="sm" onClick={() => remove(p)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Modal
        open={open}
        title="Add simulated number"
        onClose={() => setOpen(false)}
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="add-phone">Add number</Button></>}
      >
        <form id="add-phone" onSubmit={add} className="space-y-4">
          <Field label="Display number" hint="Digits with country code, e.g. 15550001111."><Input required pattern="\+?\d{7,15}" value={displayNumber} onChange={(e) => setDisplayNumber(e.target.value)} /></Field>
          <Field label="Display name"><Input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></Field>
          <ErrorText error={formError} />
        </form>
      </Modal>
    </Card>
  );
}
