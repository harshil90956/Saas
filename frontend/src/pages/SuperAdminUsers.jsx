import { useEffect, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import useAuthStore from "@/store/authStore";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { fetchSuperAdminUsers } from "@/api/superAdminUsers";
import { fetchTenants } from "@/api/tenants";
import { Users as UsersIcon, Search } from "lucide-react";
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

const SuperAdminUsers = () => {
  const { user } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [tenantFilter, setTenantFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    loadData();
  }, [roleFilter, tenantFilter, page]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (roleFilter !== "all") params.role = roleFilter;
      if (tenantFilter !== "all") params.tenant_id = tenantFilter;
      if (search.trim()) params.search = search.trim();

      const [usersRes, tenantsRes] = await Promise.all([
        fetchSuperAdminUsers(params),
        tenants.length === 0 ? fetchTenants() : Promise.resolve({ success: true, data: tenants }),
      ]);

      if (usersRes.success) {
        const rows = usersRes.data?.rows || [];
        const pagination = usersRes.data?.pagination || {};
        setUsers(rows);
        setTotal(pagination.total || rows.length);
      } else {
        toast.error(usersRes?.error?.message || "Failed to load users");
      }

      if (tenantsRes.success) {
        setTenants(tenantsRes.data || []);
      }
    } catch (error) {
      console.error("Failed to load users:", error);
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  const filteredUsers = users; // backend already filtered by params

  const totalPages = Math.max(Math.ceil(total / limit), 1);

  const getRoleBadge = (role) => {
    const base = "inline-flex px-2 py-1 rounded-full text-xs font-medium ";
    switch (role) {
      case "SUPER_ADMIN":
        return base + "bg-secondary/10 text-secondary";
      case "ADMIN":
        return base + "bg-primary/10 text-primary";
      case "MANAGER":
        return base + "bg-accent/10 text-accent-foreground";
      case "AGENT":
        return base + "bg-muted text-muted-foreground";
      default:
        return base + "bg-muted text-muted-foreground";
    }
  };

  const resolveTenantName = (tenantId) => {
    const t = tenants.find((x) => x.id === tenantId);
    return t ? t.name : tenantId;
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center px-6">
            <SidebarTrigger className="mr-4" />
            <h1 className="text-2xl font-bold text-foreground">All Users</h1>
          </header>

          <div className="p-6 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <CardTitle>Users Across Tenants</CardTitle>
                    <CardDescription>Global view of all users</CardDescription>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="relative w-64">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        placeholder="Search name or email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onBlur={() => {
                          setPage(1);
                          loadData();
                        }}
                        className="pl-10"
                      />
                    </div>
                    <Select value={roleFilter} onValueChange={setRoleFilter}>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Filter by role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All roles</SelectItem>
                        <SelectItem value="SUPER_ADMIN">Super Admin</SelectItem>
                        <SelectItem value="ADMIN">Admin</SelectItem>
                        <SelectItem value="MANAGER">Manager</SelectItem>
                        <SelectItem value="AGENT">Agent</SelectItem>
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
                ) : filteredUsers.length === 0 ? (
                  <div className="text-center py-12">
                    <UsersIcon className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No users found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Tenant</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.name}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>
                            <span className={getRoleBadge(u.role)}>{u.role}</span>
                          </TableCell>
                          <TableCell>{resolveTenantName(u.tenant_id)}</TableCell>
                          <TableCell>
                            <span
                              className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                                u.is_active
                                  ? "bg-success/10 text-success"
                                  : "bg-destructive/10 text-destructive"
                              }`}
                            >
                              {u.is_active ? "Active" : "Inactive"}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs">
                            {u.created_at
                              ? new Date(u.created_at).toLocaleDateString()
                              : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
            {totalPages > 1 && (
              <div className="flex items-center justify-end gap-3 text-sm text-muted-foreground">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default SuperAdminUsers;
