/**
 * API profile "v21.0" of the WhatsApp Cloud API.
 *
 * A profile pins every version-specific rule the simulator enforces: supported
 * endpoints, message types, limits and the error catalogue. Generic conversation
 * and delivery logic must not hard-code these values; it reads them from here.
 *
 * Source of truth: the Meta for Developers WhatsApp Cloud API reference
 * (Messages, Media, Webhooks and Error codes pages). Values that Meta documents
 * as "up to N characters" are copied as-is. Error codes that the simulator uses
 * are marked in `errorCatalogue` so they can be re-checked when the profile is
 * re-pinned to a newer version.
 */

export const PROFILE_V21_0 = {
  id: "v21.0",
  version: "v21.0",
  status: "supported",
  messagingProduct: "whatsapp",

  endpoints: {
    sendMessage: { method: "POST", path: "/{version}/{phone-number-id}/messages" },
    uploadMedia: { method: "POST", path: "/{version}/{phone-number-id}/media" },
    getMedia: { method: "GET", path: "/{version}/{media-id}" },
    downloadMedia: { method: "GET", path: "/{version}/{media-id}/download" },
  },

  supportedOutboundTypes: ["text", "image", "interactive", "template"] as const,
  supportedInteractiveTypes: ["button", "list"] as const,
  supportedInboundTypes: ["text", "image", "interactive", "button", "unknown"] as const,
  supportedStatuses: ["sent", "delivered", "read", "failed"] as const,

  limits: {
    textBodyMax: 4096,
    previewUrlRequired: false,
    captionMax: 1024,
    interactiveBodyMax: 1024,
    interactiveFooterMax: 60,
    interactiveHeaderTextMax: 60,
    buttonsMax: 3,
    buttonTitleMax: 20,
    buttonIdMax: 256,
    listButtonTextMax: 20,
    listSectionsMax: 10,
    listRowsTotalMax: 10,
    listSectionTitleMax: 24,
    listRowIdMax: 200,
    listRowTitleMax: 24,
    listRowDescriptionMax: 72,
    mediaMimeTypes: ["image/jpeg", "image/png", "image/webp"] as const,
    mediaUploadMaxBytes: 16 * 1024 * 1024,
    customerServiceWindowHours: 24,
  },
} as const;

export type ProfileV21_0 = typeof PROFILE_V21_0;

/**
 * Error catalogue used for Graph API responses. `status` is the HTTP status
 * the simulator returns; `code` / `title` follow Meta's error-object shape.
 */
export const ERROR_CATALOGUE = {
  INVALID_TOKEN: { status: 401, code: 190, type: "OAuthException", title: "Invalid OAuth access token - Cannot parse access token" },
  INVALID_PARAMETER: { status: 400, code: 100, type: "OAuthException", title: "Invalid parameter" },
  UNKNOWN_PHONE_NUMBER: { status: 404, code: 100, type: "GraphMethodException", title: "Unknown phone number ID" },
  PHONE_NUMBER_DISABLED: { status: 403, code: 10, type: "OAuthException", title: "Phone number is disabled in the simulator" },
  PROJECT_DISABLED: { status: 403, code: 10, type: "OAuthException", title: "Project is disabled in the simulator" },
  UNSUPPORTED_API_VERSION: { status: 400, code: 100, type: "GraphMethodException", title: "Unsupported API version" },
  UNSUPPORTED_MESSAGE_TYPE: { status: 400, code: 131051, type: "OAuthException", title: "Message type is not currently supported" },
  MEDIA_NOT_FOUND: { status: 400, code: 131053, type: "OAuthException", title: "Media upload error" },
  MEDIA_UNAVAILABLE: { status: 400, code: 131052, type: "OAuthException", title: "Media download error" },
  TEMPLATE_NOT_FOUND: { status: 400, code: 132001, type: "OAuthException", title: "Template name does not exist in the translation" },
  TEMPLATE_NOT_APPROVED: { status: 400, code: 132015, type: "OAuthException", title: "Template is paused or not approved" },
  OUTSIDE_SESSION_WINDOW: { status: 400, code: 131047, type: "OAuthException", title: "Re-engagement message" },
  MESSAGE_UNDELIVERABLE: { status: 400, code: 131026, type: "OAuthException", title: "Message undeliverable" },
  INTERNAL: { status: 500, code: 1, type: "OAuthException", title: "An unknown error occurred" },
} as const;

export type ErrorKey = keyof typeof ERROR_CATALOGUE;
