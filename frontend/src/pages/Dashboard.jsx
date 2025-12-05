import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Building, CalendarCheck, TrendingUp, Phone, Mail } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import useAuthStore from "@/store/authStore";
import { fetchLeads, fetchMyLeads } from "@/api/leads";
import { fetchProjects } from "@/api/projects";
import { fetchBookings, fetchMyBookings } from "@/api/bookings";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ROLES } from "@/lib/roleUtils";

const Dashboard = () => {
  const { user } = useAuthStore();
  const [stats, setStats] = useState({ totalLeads: 0, activeProjects: 0, bookingsThisMonth: 0, revenue: 0 });
  const [recentLeads, setRecentLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, [user?.role]);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const isAgent = user?.role === ROLES.AGENT;
      const [leadsRes, projectsRes, bookingsRes] = await Promise.all([
        isAgent ? fetchMyLeads({ limit: 5 }) : fetchLeads({ limit: 5 }),
        fetchProjects(),
        isAgent ? fetchMyBookings() : fetchBookings(),
      ]);
      const leads = leadsRes.success ? leadsRes.data || [] : [];
      const projects = projectsRes.success ? projectsRes.data || [] : [];
      const bookings = bookingsRes.success ? bookingsRes.data || [] : [];
      setStats({
        totalLeads: leads.length,
        activeProjects: projects.length,
        bookingsThisMonth: bookings.length,
        revenue: bookings.reduce((sum, b) => sum + (b.amount || 0), 0),
      });
      setRecentLeads(leads.slice(0, 5));
    } catch (error) {
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const statsCards = [
    { title: user?.role === ROLES.AGENT ? "My Leads" : "Total Leads", value: stats.totalLeads.toString(), icon: Users, color: "text-primary" },
    { title: "Active Projects", value: stats.activeProjects.toString(), icon: Building, color: "text-secondary" },
    { title: "Bookings", value: stats.bookingsThisMonth.toString(), icon: CalendarCheck, color: "text-success" },
    { title: "Revenue", value: stats.revenue > 0 ? `₹${(stats.revenue / 100000).toFixed(1)}L` : "₹0", icon: TrendingUp, color: "text-warning" },
  ];

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center px-6">
            <SidebarTrigger className="mr-4" />
            <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
          </header>
          <div className="p-6 space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {statsCards.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <Card key={index}>
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">{stat.title}</CardTitle>
                      <Icon className={`w-5 h-5 ${stat.color}`} />
                    </CardHeader>
                    <CardContent>
                      {loading ? <Skeleton className="h-8 w-16" /> : <div className="text-3xl font-bold">{stat.value}</div>}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Recent Leads</CardTitle>
                <CardDescription>Latest leads in the system</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
                ) : recentLeads.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No leads found</p>
                ) : (
                  <div className="space-y-4">
                    {recentLeads.map((lead) => (
                      <div key={lead.id} className="flex items-center justify-between p-4 rounded-lg border">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <Users className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-semibold">{lead.name}</p>
                            <p className="text-sm text-muted-foreground">{lead.phone || lead.email || "—"}</p>
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${lead.status === "NEW" ? "bg-primary/10 text-primary" : "bg-secondary/10 text-secondary"}`}>
                          {lead.status?.replace("_", " ") || "NEW"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default Dashboard;
