import type { ComponentType } from "react";
import OverviewTab from "./Overview";
import ConfigurationTab from "./Configuration";
import PhoneNumbersTab from "./PhoneNumbers";
import ConversationsTab from "./Conversations";
import ApiLogsTab from "./ApiLogs";
import WebhooksTab from "./Webhooks";
import TemplatesTab from "./Templates";
import MediaTab from "./Media";

export type TabKey = "overview" | "configuration" | "phone-numbers" | "conversations" | "api-logs" | "webhooks" | "templates" | "media";

export const TAB_COMPONENTS: Record<TabKey, ComponentType> = {
  overview: OverviewTab,
  configuration: ConfigurationTab,
  "phone-numbers": PhoneNumbersTab,
  conversations: ConversationsTab,
  "api-logs": ApiLogsTab,
  webhooks: WebhooksTab,
  templates: TemplatesTab,
  media: MediaTab,
};
