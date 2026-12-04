import type { ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import LoginPage from "./pages/Login";
import DashboardPage from "./pages/Dashboard";
import ProjectsPage from "./pages/Projects";
import ProjectLayout from "./pages/ProjectLayout";
import OverviewTab from "./pages/project/Overview";
import ConfigurationTab from "./pages/project/Configuration";
import PhoneNumbersTab from "./pages/project/PhoneNumbers";
import ConversationsTab from "./pages/project/Conversations";
import ApiLogsTab from "./pages/project/ApiLogs";
import WebhooksTab from "./pages/project/Webhooks";
import TemplatesTab from "./pages/project/Templates";
import MediaTab from "./pages/project/Media";
import { ProjectPickerPage } from "./pages/global/ProjectPicker";
import SettingsPage from "./pages/Settings";

function Protected({ children }: { children: ReactNode }) {
  const { user, checked } = useAuth();
  const location = useLocation();
  if (!checked) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <Protected>
            <Layout />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:id" element={<ProjectLayout />}>
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<OverviewTab />} />
          <Route path="configuration" element={<ConfigurationTab />} />
          <Route path="phone-numbers" element={<PhoneNumbersTab />} />
          <Route path="conversations" element={<ConversationsTab />} />
          <Route path="api-logs" element={<ApiLogsTab />} />
          <Route path="webhooks" element={<WebhooksTab />} />
          <Route path="templates" element={<TemplatesTab />} />
          <Route path="media" element={<MediaTab />} />
        </Route>
        <Route path="conversations" element={<ProjectPickerPage title="Conversations" tab="conversations" />} />
        <Route path="api-inspector" element={<ProjectPickerPage title="API Inspector" tab="api-logs" />} />
        <Route path="webhook-events" element={<ProjectPickerPage title="Webhook Events" tab="webhooks" />} />
        <Route path="templates" element={<ProjectPickerPage title="Templates" tab="templates" />} />
        <Route path="media" element={<ProjectPickerPage title="Media" tab="media" />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
