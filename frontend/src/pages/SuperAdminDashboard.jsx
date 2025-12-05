import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Users, Activity, TrendingUp } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import useAuthStore from "@/store/authStore";
import { useEffect, useState } from "react";
import { fetchTenants } from "@/api/tenants";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const SuperAdminDashboard = () => {
  const { user } = useAuthStore();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadTenants = async () => {
      try {
        const response = await fetchTenants();
        if (response.success) {
          setTenants(response.data || []);
        }
      } catch (error) {
        console.error("Failed to load tenants:", error);
        toast.error("Failed to load tenant data");
      } finally {
        setLoading(false);
      }
    };
    loadTenants();
  }, []);

  const statsCards = [
    {
      title: "Total Tenants",
      value: tenants.length.toString(),
      change: "Active builders on platform",
      icon: Building2,
      color: "text-primary",
    },
    {
      title: "Active Users",
      value: "—",
      change: "Across all tenants",
      icon: Users,
      color: "text-secondary",
    },
    {
      title: "System Health",
      value: "100%",
      change: "All systems operational",
      icon: Activity,
      color: "text-success",
    },
    {
      title: "Monthly Growth",
      value: "—",
      change: "New signups this month",
      icon: TrendingUp,
      color: "text-warning",
    },
  ];

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center px-6">
            <SidebarTrigger className="mr-4" />
            <h1 className="text-2xl font-bold text-foreground">Super Admin Dashboard</h1>
          </header>

          <div className="p-6 space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {statsCards.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <Card key={index} className="hover:shadow-md transition-shadow">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        {stat.title}
                      </CardTitle>
                      <Icon className={`w-5 h-5 ${stat.color}`} />
                    </CardHeader>
                    <CardContent>
                      {loading ? (
                        <Skeleton className="h-8 w-16" />
                      ) : (
                        <>
                          <div className="text-3xl font-bold text-foreground">{stat.value}</div>
                          <p className="text-xs text-muted-foreground mt-1">{stat.change}</p>
                        </>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Recent Tenants</CardTitle>
                <CardDescription>Builder companies on the platform</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : tenants.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No tenants found</p>
                ) : (
                  <div className="space-y-4">
                    {tenants.slice(0, 5).map((tenant) => (
                      <div 
                        key={tenant.id} 
                        className="flex items-center justify-between p-4 rounded-lg border bg-card hover:shadow-sm transition-shadow"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                            <Building2 className="w-5 h-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">{tenant.name}</p>
                            <p className="text-sm text-muted-foreground">{tenant.domain || "—"}</p>
                          </div>
                        </div>
                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                          tenant.is_active ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                        }`}>
                          {tenant.is_active ? "Active" : "Inactive"}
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

export default SuperAdminDashboard;
