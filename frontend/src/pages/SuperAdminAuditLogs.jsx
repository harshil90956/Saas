import { useEffect, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import useAuthStore from "@/store/authStore";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { fetchAuditLogs } from "@/api/auditLogs";
import { fetchTenants } from "@/api/tenants";
import { Badge } from "@/components/ui/badge";
import { Info, Search } from "lucide-react";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const SuperAdminAuditLogs = () => {
  const { user } = useAuthStore();
  const [logs, setLogs] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [tenantFilter, setTenantFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    loadData();
  }, [actionFilter, tenantFilter, page]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (actionFilter !== "all") params.action = actionFilter;
      if (tenantFilter !== "all") params.tenant_id = tenantFilter;
      if (search.trim()) params.search = search.trim();

      const [logsRes, tenantsRes] = await Promise.all([
        fetchAuditLogs(params),
        tenants.length === 0 ? fetchTenants() : Promise.resolve({ success: true, data: tenants }),
      ]);

      if (logsRes.success) {
        const rows = logsRes.data?.rows || [];
        const pagination = logsRes.data?.pagination || {};
        setLogs(rows);
        setTotal(pagination.total || rows.length);
      } else {
        toast.error(logsRes?.error?.message || "Failed to load audit logs");
      }

      if (tenantsRes.success) {
        setTenants(tenantsRes.data || []);
      }
    } catch (error) {
      console.error("Failed to load audit logs:", error);
      toast.error("Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.max(Math.ceil(total / limit), 1);

  const resolveTenantName = (tenantId) => {
    const t = tenants.find((x) => x.id === tenantId);
    return t ? t.name : tenantId;
  };

  const formatChanges = (changes) => {
    try {
      return JSON.stringify(changes || {}, null, 2);
    } catch {
      return "{}";
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center px-6">
            <SidebarTrigger className="mr-4" />
            <h1 className="text-2xl font-bold text-foreground">Audit Logs</h1>
          </header>

          <div className="p-6 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <CardTitle>User Management Activity</CardTitle>
                    <CardDescription>
                      View who created, updated, or deleted users across tenants
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="relative w-64">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        placeholder="Search actor or target..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onBlur={() => {
                          setPage(1);
                          loadData();
                        }}
                        className="pl-10"
                      />
                    </div>
                    <Select value={actionFilter} onValueChange={setActionFilter}>
                      <SelectTrigger className="w-44">
                        <SelectValue placeholder="Filter by action" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All actions</SelectItem>
                        <SelectItem value="USER_CREATED">User Created</SelectItem>
                        <SelectItem value="USER_UPDATED">User Updated</SelectItem>
                        <SelectItem value="USER_DELETED">User Deleted</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={tenantFilter} onValueChange={setTenantFilter}>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Filter by tenant" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All tenants</SelectItem>
                        {tenants.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-4">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : logs.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <p>No audit entries found</p>
                  </div>
                ) : (
                  <TooltipProvider>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Actor</TableHead>
                          <TableHead>Target User</TableHead>
                          <TableHead>Action</TableHead>
                          <TableHead>Tenant</TableHead>
                          <TableHead>Changes</TableHead>
                          <TableHead>Time</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell>
                              {log.actor_name || log.actor_email || log.performed_by}
                            </TableCell>
                            <TableCell>
                              {log.target_name || log.target_email || log.target_user}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{log.action}</Badge>
                            </TableCell>
                            <TableCell>
                              {log.tenant_name || (log.tenant_id ? resolveTenantName(log.tenant_id) : "—")}
                            </TableCell>
                            <TableCell>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="secondary" className="cursor-pointer flex items-center gap-1">
                                    <Info className="w-3 h-3" />
                                    View
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-md">
                                  <pre className="text-xs whitespace-pre-wrap">
                                    {formatChanges(log.changes)}
                                  </pre>
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {log.created_at
                                ? new Date(log.created_at).toLocaleString()
                                : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TooltipProvider>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default SuperAdminAuditLogs;
