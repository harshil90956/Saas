import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/providers/AuthProvider";
import AuthGuard from "@/components/AuthGuard";
import RoleGuard from "@/components/RoleGuard";
import { ROLES } from "@/lib/roleUtils";

// Pages
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Leads from "./pages/Leads";
import LeadDetails from "./pages/LeadDetails";
import AssignLeads from "./pages/AssignLeads";
import LeadsAnalytics from "./pages/LeadsAnalytics";
import Projects from "./pages/Projects";
import Units from "./pages/Units";
import Bookings from "./pages/Bookings";
import Forbidden from "./pages/Forbidden";
import SuperAdminDashboard from "./pages/SuperAdminDashboard";
import Tenants from "./pages/Tenants";
import SuperAdminAdmins from "./pages/SuperAdminAdmins";
import SuperAdminUsers from "./pages/SuperAdminUsers";
import SuperAdminAuditLogs from "./pages/SuperAdminAuditLogs";
import Users from "./pages/Users";
import MyLeads from "./pages/MyLeads";
import MyBookings from "./pages/MyBookings";
import Settings from "./pages/Settings";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forbidden" element={<Forbidden />} />

            {/* SUPER_ADMIN routes */}
            <Route
              path="/super-admin/dashboard"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.SUPER_ADMIN]}>
                    <SuperAdminDashboard />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/analytics/leads"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT]}>
                    <LeadsAnalytics />
                  </RoleGuard>
                </AuthGuard>
              }
            />

            {/* Common settings route for tenant users */}
            <Route
              path="/settings"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT]}>
                    <Settings />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/super-admin/admins"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.SUPER_ADMIN]}>
                    <SuperAdminAdmins />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/super-admin/users"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.SUPER_ADMIN]}>
                    <SuperAdminUsers />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/super-admin/audit-logs"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.SUPER_ADMIN]}>
                    <SuperAdminAuditLogs />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/tenants"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.SUPER_ADMIN]}>
                    <Tenants />
                  </RoleGuard>
                </AuthGuard>
              }
            />

            {/* ADMIN routes */}
            <Route
              path="/users"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN]}>
                    <Users />
                  </RoleGuard>
                </AuthGuard>
              }
            />

            {/* ADMIN + MANAGER routes */}
            <Route
              path="/dashboard"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT]}>
                    <Dashboard />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/leads"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
                    <Leads />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/assign-leads"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
                    <AssignLeads />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/leads/:id"
              element={
                <AuthGuard>
                  <RoleGuard
                    allowedRoles={[ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT]}
                  >
                    <LeadDetails />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/projects"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
                    <Projects />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/units"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
                    <Units />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/bookings"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]}>
                    <Bookings />
                  </RoleGuard>
                </AuthGuard>
              }
            />

            {/* AGENT routes */}
            <Route
              path="/my-leads"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.AGENT]}>
                    <MyLeads />
                  </RoleGuard>
                </AuthGuard>
              }
            />
            <Route
              path="/my-bookings"
              element={
                <AuthGuard>
                  <RoleGuard allowedRoles={[ROLES.AGENT]}>
                    <MyBookings />
                  </RoleGuard>
                </AuthGuard>
              }
            />

            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
