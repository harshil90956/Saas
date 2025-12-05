import { Home, Users, Building, FileText, CalendarCheck, Settings, LogOut, Building2, ShieldCheck, ClipboardList, BarChart3 } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useNavigate } from "react-router-dom";
import useAuthStore from "@/store/authStore";
import { ROLES } from "@/lib/roleUtils";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";

// SUPER_ADMIN menu - Platform level
const superAdminMenuItems = [
  { title: "Dashboard", url: "/super-admin/dashboard", icon: Home },
  { title: "Tenants", url: "/tenants", icon: Building2 },
  { title: "Tenant Admins", url: "/super-admin/admins", icon: Users },
  { title: "Users", url: "/super-admin/users", icon: Users },
  { title: "Audit Logs", url: "/super-admin/audit-logs", icon: ClipboardList },
];

// ADMIN menu - Full CRM access
const adminMenuItems = [
  { title: "Dashboard", url: "/dashboard", icon: Home },
  { title: "Leads", url: "/leads", icon: Users },
  { title: "Assign Leads", url: "/assign-leads", icon: Users },
  { title: "Analytics", url: "/analytics/leads", icon: BarChart3 },
  { title: "Projects", url: "/projects", icon: Building },
  { title: "Units", url: "/units", icon: FileText },
  { title: "Bookings", url: "/bookings", icon: CalendarCheck },
  { title: "Users", url: "/users", icon: Users },
];

// MANAGER menu - No user management
const managerMenuItems = [
  { title: "Dashboard", url: "/dashboard", icon: Home },
  { title: "Leads", url: "/leads", icon: Users },
  { title: "Assign Leads", url: "/assign-leads", icon: Users },
  { title: "Analytics", url: "/analytics/leads", icon: BarChart3 },
  { title: "Projects", url: "/projects", icon: Building },
  { title: "Units", url: "/units", icon: FileText },
  { title: "Bookings", url: "/bookings", icon: CalendarCheck },
];

// AGENT menu - Only assigned leads and bookings
const agentMenuItems = [
  { title: "Dashboard", url: "/dashboard", icon: Home },
  { title: "My Leads", url: "/my-leads", icon: Users },
  { title: "Analytics", url: "/analytics/leads", icon: BarChart3 },
  { title: "My Bookings", url: "/my-bookings", icon: CalendarCheck },
];

function getMenuItemsForRole(role) {
  switch (role) {
    case ROLES.SUPER_ADMIN:
      return superAdminMenuItems;
    case ROLES.ADMIN:
      return adminMenuItems;
    case ROLES.MANAGER:
      return managerMenuItems;
    case ROLES.AGENT:
      return agentMenuItems;
    default:
      return agentMenuItems;
  }
}

export function AppSidebar({ userRole }) {
  const navigate = useNavigate();
  const { logout, user } = useAuthStore();
  const role = userRole || user?.role;
  const menuItems = getMenuItemsForRole(role);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <Sidebar>
      <SidebarContent>
        <div className="px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
              <Building className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h2 className="font-bold text-sidebar-foreground">RealEstate CRM</h2>
              <p className="text-xs text-muted-foreground">
                {role === ROLES.SUPER_ADMIN ? "Super Admin" : "Builder Portal"}
              </p>
            </div>
          </div>
        </div>

        <SidebarGroup>
          <SidebarGroupLabel>
            {role === ROLES.SUPER_ADMIN ? "Platform" : "Main Menu"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      className="hover:bg-sidebar-accent" 
                      activeClassName="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    >
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {role !== ROLES.SUPER_ADMIN && (
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink to="/settings" className="hover:bg-sidebar-accent">
                      <Settings className="w-4 h-4" />
                      <span>Settings</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <div className="px-4 py-2 text-xs text-muted-foreground border-t">
          <p className="font-medium text-foreground">{user?.name || "User"}</p>
          <p>{user?.email}</p>
          <p className="mt-1 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            {role || "Unknown Role"}
          </p>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={handleLogout}>
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
