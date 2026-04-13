import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import ErrorBoundary from "./components/common/ErrorBoundary";

import Login    from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import CitizenLayout from "./pages/citizen/CitizenLayout";
import IssueMap      from "./pages/citizen/IssueMap";
import ReportIssue   from "./pages/citizen/ReportIssue";
import MyIssues      from "./pages/citizen/MyIssues";
import IssueDetail   from "./pages/citizen/IssueDetail";

import AdminLayout    from "./pages/admin/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminAnalytics from "./pages/admin/AdminAnalytics";
import AdminMap       from "./pages/admin/AdminMap";
import ManageWorkers  from "./pages/admin/ManageWorkers";

import WorkerLayout from "./pages/worker/WorkerLayout";
import WorkerTasks  from "./pages/worker/WorkerTasks";
import UpdateIssue  from "./pages/worker/UpdateIssue";

import PublicDashboard from "./pages/public/PublicDashboard";

const Spinner = () => (
  <div className="flex items-center justify-center h-screen bg-slate-50">
    <div className="text-center">
      <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
      <p className="text-slate-500 text-sm">Loading…</p>
    </div>
  </div>
);

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user)   return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
};

const RoleRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user)            return <Navigate to="/public" replace />;
  if (user.role === "admin")  return <Navigate to="/admin/dashboard" replace />;
  if (user.role === "worker") return <Navigate to="/worker/tasks"    replace />;
  return <Navigate to="/citizen/map" replace />;
};

const wb = (C) => <ErrorBoundary><C /></ErrorBoundary>;

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <ErrorBoundary>
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/"       element={<RoleRedirect />} />
              <Route path="/public" element={<PublicDashboard />} />
              <Route path="/login"    element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Citizen */}
              <Route path="/citizen" element={<ProtectedRoute roles={["citizen"]}><CitizenLayout /></ProtectedRoute>}>
                <Route index             element={<Navigate to="map" replace />} />
                <Route path="map"        element={wb(IssueMap)} />
                <Route path="report"     element={wb(ReportIssue)} />
                <Route path="issues"     element={wb(MyIssues)} />
                <Route path="issue/:id"  element={wb(IssueDetail)} />
              </Route>

              {/* Admin */}
              <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><AdminLayout /></ProtectedRoute>}>
                <Route index             element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard"  element={wb(AdminDashboard)} />
                <Route path="analytics"  element={wb(AdminAnalytics)} />
                <Route path="map"        element={wb(AdminMap)} />
                <Route path="workers"    element={wb(ManageWorkers)} />
                <Route path="issue/:id"  element={wb(IssueDetail)} />
              </Route>

              {/* Worker */}
              <Route path="/worker" element={<ProtectedRoute roles={["worker"]}><WorkerLayout /></ProtectedRoute>}>
                <Route index             element={<Navigate to="tasks" replace />} />
                <Route path="tasks"      element={wb(WorkerTasks)} />
                <Route path="update/:id" element={wb(UpdateIssue)} />
                <Route path="issue/:id"  element={wb(IssueDetail)} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ErrorBoundary>
      </SocketProvider>
    </AuthProvider>
  );
}
