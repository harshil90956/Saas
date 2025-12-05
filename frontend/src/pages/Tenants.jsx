import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Building2, Plus, Search, MoreVertical, UserPlus } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import useAuthStore from "@/store/authStore";
import { fetchTenants, createTenant, onboardTenant } from "@/api/tenants";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const Tenants = () => {
  const { user } = useAuthStore();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", domain: "" });

  const [isOnboardDialogOpen, setIsOnboardDialogOpen] = useState(false);
  const [onboarding, setOnboarding] = useState(false);
  const [onboardForm, setOnboardForm] = useState({
    name: "",
    domain: "",
    adminName: "",
    adminEmail: "",
    adminPhone: "",
  });

  useEffect(() => {
    loadTenants();
  }, []);

  const loadTenants = async () => {
    setLoading(true);
    try {
      const response = await fetchTenants();
      if (response.success) {
        setTenants(response.data || []);
      }
    } catch (error) {
      console.error("Failed to load tenants:", error);
      toast.error("Failed to load tenants");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTenant = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Tenant name is required");
      return;
    }
    setCreating(true);
    try {
      const response = await createTenant({
        name: form.name.trim(),
        domain: form.domain.trim() || undefined,
      });
      if (response.success) {
        toast.success("Tenant created successfully");
        setIsDialogOpen(false);
        setForm({ name: "", domain: "" });
        await loadTenants();
      } else {
        const message = response?.error?.message || "Failed to create tenant";
        toast.error(message);
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to create tenant";
      toast.error(backendMessage);
    } finally {
      setCreating(false);
    }
  };

  const handleOnboardTenant = async (e) => {
    e.preventDefault();
    if (!onboardForm.name.trim()) {
      toast.error("Tenant name is required");
      return;
    }
    if (!onboardForm.adminName.trim()) {
      toast.error("Admin name is required");
      return;
    }
    if (!onboardForm.adminEmail.trim()) {
      toast.error("Admin email is required");
      return;
    }

    setOnboarding(true);
    try {
      const payload = {
        name: onboardForm.name.trim(),
        domain: onboardForm.domain.trim() || undefined,
        admin: {
          name: onboardForm.adminName.trim(),
          email: onboardForm.adminEmail.trim(),
          phone: onboardForm.adminPhone.trim() || undefined,
        },
      };

      const response = await onboardTenant(payload);
      if (response.success) {
        toast.success("Tenant onboarded and admin user created");
        setIsOnboardDialogOpen(false);
        setOnboardForm({
          name: "",
          domain: "",
          adminName: "",
          adminEmail: "",
          adminPhone: "",
        });
        await loadTenants();
      } else {
        const message = response?.error?.message || "Failed to onboard tenant";
        toast.error(message);
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to onboard tenant";
      toast.error(backendMessage);
    } finally {
      setOnboarding(false);
    }
  };

  const filteredTenants = tenants.filter((tenant) =>
    tenant.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    tenant.domain?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center justify-between px-6">
            <div className="flex items-center">
              <SidebarTrigger className="mr-4" />
              <h1 className="text-2xl font-bold text-foreground">Tenants</h1>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Tenant
              </Button>
              <Button onClick={() => setIsOnboardDialogOpen(true)}>
                <UserPlus className="w-4 h-4 mr-2" />
                Onboard Tenant
              </Button>
            </div>
          </header>

          <div className="p-6 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>All Tenants</CardTitle>
                    <CardDescription>Manage builder companies on the platform</CardDescription>
                  </div>
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      placeholder="Search tenants..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="space-y-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : filteredTenants.length === 0 ? (
                  <div className="text-center py-12">
                    <Building2 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No tenants found</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Domain</TableHead>
                        <TableHead>Plan</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead className="w-12"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTenants.map((tenant) => (
                        <TableRow key={tenant.id}>
                          <TableCell className="font-medium">{tenant.name}</TableCell>
                          <TableCell>{tenant.domain || "—"}</TableCell>
                          <TableCell>{tenant.subscription_plan || "Free"}</TableCell>
                          <TableCell>
                            <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                              tenant.is_active ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                            }`}>
                              {tenant.is_active ? "Active" : "Inactive"}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {tenant.created_at ? new Date(tenant.created_at).toLocaleDateString() : "—"}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Tenant</DialogTitle>
                <DialogDescription>
                  Create a new builder company. Only SUPER_ADMIN can perform this action.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateTenant} className="space-y-4 mt-2">
                <div className="space-y-2">
                  <Label htmlFor="tenant-name">Name</Label>
                  <Input
                    id="tenant-name"
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="Laxmi Group"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tenant-domain">Domain (optional)</Label>
                  <Input
                    id="tenant-domain"
                    value={form.domain}
                    onChange={(e) => setForm((prev) => ({ ...prev, domain: e.target.value }))}
                    placeholder="laxmigroup.in"
                  />
                </div>
                <DialogFooter className="mt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (!creating) {
                        setIsDialogOpen(false);
                      }
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={creating}>
                    {creating ? "Creating..." : "Create Tenant"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={isOnboardDialogOpen} onOpenChange={setIsOnboardDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Onboard Tenant</DialogTitle>
                <DialogDescription>
                  Create a new tenant and onboard a default admin user. Only SUPER_ADMIN can perform this action.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleOnboardTenant} className="space-y-4 mt-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="onboard-tenant-name">Tenant Name</Label>
                    <Input
                      id="onboard-tenant-name"
                      value={onboardForm.name}
                      onChange={(e) =>
                        setOnboardForm((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="Laxmi Group"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="onboard-tenant-domain">Domain (optional)</Label>
                    <Input
                      id="onboard-tenant-domain"
                      value={onboardForm.domain}
                      onChange={(e) =>
                        setOnboardForm((prev) => ({ ...prev, domain: e.target.value }))
                      }
                      placeholder="laxmigroup.in"
                    />
                  </div>
                </div>

                <div className="border-t pt-4 mt-2 space-y-4">
                  <div>
                    <p className="text-sm font-medium">Admin User</p>
                    <p className="text-xs text-muted-foreground">
                      Details of the primary admin user who will manage this tenant.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="admin-name">Admin Name</Label>
                      <Input
                        id="admin-name"
                        value={onboardForm.adminName}
                        onChange={(e) =>
                          setOnboardForm((prev) => ({ ...prev, adminName: e.target.value }))
                        }
                        placeholder="Rahul Shah"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="admin-email">Admin Email</Label>
                      <Input
                        id="admin-email"
                        type="email"
                        value={onboardForm.adminEmail}
                        onChange={(e) =>
                          setOnboardForm((prev) => ({ ...prev, adminEmail: e.target.value }))
                        }
                        placeholder="rahul@laxmigroup.in"
                        required
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <Label htmlFor="admin-phone">Admin Phone (optional)</Label>
                      <Input
                        id="admin-phone"
                        value={onboardForm.adminPhone}
                        onChange={(e) =>
                          setOnboardForm((prev) => ({ ...prev, adminPhone: e.target.value }))
                        }
                        placeholder="+91 98765 43210"
                      />
                    </div>
                  </div>
                </div>

                <DialogFooter className="mt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (!onboarding) {
                        setIsOnboardDialogOpen(false);
                      }
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={onboarding}>
                    {onboarding ? "Onboarding..." : "Onboard Tenant"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default Tenants;
