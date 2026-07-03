import { useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { AppShell } from "@/components/layout/AppShell";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Leads from "@/pages/Leads";
import Pipeline from "@/pages/Pipeline";
import LeadProfile from "@/pages/LeadProfile";
import Admissions from "@/pages/Admissions";
import Students from "@/pages/Students";
import StudentProfile from "@/pages/StudentProfile";
import Courses from "@/pages/Courses";
import Batches from "@/pages/Batches";
import Payments from "@/pages/Payments";
import Tasks from "@/pages/Tasks";
import FollowUps from "@/pages/FollowUps";
import Analytics from "@/pages/Analytics";
import Counselors from "@/pages/Counselors";
import Campaigns from "@/pages/Campaigns";
import Reports from "@/pages/Reports";
import Settings from "@/pages/Settings";
import ActivityLog from "@/pages/ActivityLog";
import DeletionRequests from "@/pages/DeletionRequests";
import NotFound from "@/pages/NotFound";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useAuth((s) => s.token);
  const authDisabled = useAuth((s) => s.authDisabled);
  const location = useLocation();
  if (!token) {
    // Desktop mode: auto sign-in is in flight — show a loader, never the login screen.
    if (authDisabled) {
      return (
        <div className="flex h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      );
    }
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <>{children}</>;
}

/** Admin-only pages. Staff (counselors/reception) are redirected to their leads. */
function AdminRoute({ children }: { children: React.ReactNode }) {
  const role = useAuth((s) => s.user?.role);
  if (role && role !== "ADMIN") return <Navigate to="/leads" replace />;
  return <>{children}</>;
}

export default function App() {
  const { token, setUser, setAuth, setAuthDisabled } = useAuth();

  // Desktop single-user mode: detect whether login is disabled, then auto sign-in.
  const { data: config } = useQuery({
    queryKey: ["config"],
    queryFn: async () => (await api.get<{ authDisabled: boolean }>("/config")).data,
    staleTime: Infinity,
  });
  useEffect(() => {
    if (!config) return;
    setAuthDisabled(config.authDisabled);
    if (config.authDisabled && !token) {
      // No password needed — the API auto-injects the admin user.
      api.get("/auth/me").then(({ data }) => setAuth("local-session", data)).catch(() => {});
    }
  }, [config, token, setAuth, setAuthDisabled]);

  // Refresh current user + cache institute name for the sidebar.
  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await api.get("/auth/me")).data,
    enabled: !!token,
  });
  useEffect(() => {
    if (me) setUser(me);
  }, [me, setUser]);

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get("/settings")).data,
    enabled: !!token,
  });
  useEffect(() => {
    (window as unknown as { __crmSettings?: unknown }).__crmSettings = settings;
  }, [settings]);

  return (
    <Routes>
      <Route path="/login" element={token || config?.authDisabled ? <Navigate to="/" replace /> : <Login />} />
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        {/* Admin-only landing; staff are redirected to /leads */}
        <Route path="/" element={<AdminRoute><Dashboard /></AdminRoute>} />
        {/* Staff-accessible */}
        <Route path="/leads" element={<Leads />} />
        <Route path="/leads/:id" element={<LeadProfile />} />
        <Route path="/pipeline" element={<Pipeline />} />
        <Route path="/admissions" element={<Admissions />} />
        <Route path="/students" element={<Students />} />
        <Route path="/students/:id" element={<StudentProfile />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/follow-ups" element={<FollowUps />} />
        <Route path="/settings" element={<Settings />} />
        {/* Admin-only */}
        <Route path="/courses" element={<AdminRoute><Courses /></AdminRoute>} />
        <Route path="/batches" element={<AdminRoute><Batches /></AdminRoute>} />
        <Route path="/analytics" element={<AdminRoute><Analytics /></AdminRoute>} />
        <Route path="/counselors" element={<AdminRoute><Counselors /></AdminRoute>} />
        <Route path="/campaigns" element={<AdminRoute><Campaigns /></AdminRoute>} />
        <Route path="/reports" element={<AdminRoute><Reports /></AdminRoute>} />
        <Route path="/activity-log" element={<AdminRoute><ActivityLog /></AdminRoute>} />
        <Route path="/deletion-requests" element={<AdminRoute><DeletionRequests /></AdminRoute>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
