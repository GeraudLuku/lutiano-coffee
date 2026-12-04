/** Management API shapes used by the UI. The UI renders what the backend returns; it never invents message structures. */
export type Project = {
  id: string;
  name: string;
  description: string;
  status: "active" | "disabled";
  apiVersion: string;
  wabaId: string;
  webhookUrl: string | null;
  webhookVerifiedAt: string | null;
  clockOffsetMs: number;
  settings: ProjectSettings;
  createdAt: string;
  updatedAt: string;
};

export type ProjectSettings = {
  sessionWindowHours: number;
  enforceSessionWindow: boolean;
  autoAdvanceStatuses: boolean;
  deliveryDelayMs: number;
};

export type PhoneNumber = { id: string; phoneNumberId: string; displayNumber: string; displayName: string; status: "active" | "disabled" };
export type Contact = { id: string; waId: string; displayName: string; createdAt: string };
export type Conversation = {
  id: string;
  phoneNumberId: string;
  contactId: string;
  lastInboundAt: string | null;
  clearedAt: string | null;
  updatedAt: string;
  contactName: string;
  waId: string;
  phoneDisplayName: string;
  phoneNumber: string;
  lastMessageType: string | null;
};
export type Message = {
  id: string;
  conversationId: string;
  wamid: string;
  direction: "inbound" | "outbound";
  type: string;
  status: string;
  payload: any;
  error: any;
  statusUpdatedAt: string;
  createdAt: string;
};
export type Template = {
  id: string;
  name: string;
  language: string;
  category: string;
  status: "approved" | "pending" | "rejected" | "paused";
  components: any[];
  createdAt: string;
};
export type MediaItem = { id: string; mediaId: string; mimeType: string; fileSize: number; originalFilename: string; sha256: string; createdAt: string };
export type WebhookEvent = {
  id: string;
  projectId: string;
  eventType: string;
  status: string;
  attempts: number;
  messageWamid: string | null;
  contactWaId: string | null;
  originEventId: string | null;
  isReplay: boolean;
  lastError: string | null;
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
  payload: unknown;
};
export type Delivery = {
  id: string;
  attemptNumber: number;
  destinationUrl: string;
  requestHeaders: Record<string, string>;
  responseStatus: number | null;
  responseBody: string | null;
  error: string | null;
  simulated: boolean;
  durationMs: number;
  deliveredAt: string;
};
export type ApiLogRow = { id: string; method: string; path: string; phoneNumberId: string | null; responseStatus: number; errorCode: number | null; durationMs: number; createdAt: string };
export type Scenario = { id: string; name: string; kind: string; configuration: Record<string, unknown>; enabled: boolean };
export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number; totalPages: number };
