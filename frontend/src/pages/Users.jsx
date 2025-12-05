import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Users as UsersIcon, Plus, Search, MoreVertical } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import useAuthStore from "@/store/authStore";
import { fetchUsers, createUser, fetchManagers, updateUser, deleteUser } from "@/api/users";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLES } from "@/lib/roleUtils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const Users = () => {
  const { user } = useAuthStore();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [activeFilter, setActiveFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [total, setTotal] = useState(0);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [managers, setManagers] = useState([]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    role: ROLES.MANAGER,
    manager_id: "",
  });
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    role: "",
    manager_id: "",
    is_active: true,
  });

  useEffect(() => {
    loadUsers();
    loadManagers();
  }, [searchTerm, roleFilter, activeFilter, page]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (roleFilter !== "all") params.role = roleFilter;
      if (activeFilter !== "all") params.is_active = activeFilter === "active";

      const response = await fetchUsers(params);
      if (response.success) {
        const rows = response.data?.rows || [];
        const pagination = response.data?.pagination || {};
        setUsers(rows);
        setTotal(pagination.total || rows.length);
      } else {
        toast.error(response?.error?.message || "Failed to load users");
      }
    } catch (error) {
      console.error("Failed to load users:", error);
      const backendMessage = error?.response?.data?.error?.message || "Failed to load users";
      toast.error(backendMessage);
    } finally {
      setLoading(false);
    }
  };

  const loadManagers = async () => {
    try {
      const response = await fetchManagers();
      if (response.success) {
        const rows = response.data?.rows || response.data || [];
        setManagers(rows);
      }
    } catch (error) {
      // non-fatal
    }
  };

  const allowedRolesForCreator = () => {
    if (user?.role === ROLES.ADMIN) {
      return [ROLES.ADMIN, ROLES.MANAGER, ROLES.AGENT];
    }
    if (user?.role === ROLES.MANAGER) {
      return [ROLES.AGENT];
    }
    return [];
  };

  const canEditUser = (target) => {
    if (!user || !target) return false;
    const role = user.role;
    const targetRole = target.role;
    if (role === ROLES.ADMIN) {
      // Cannot edit self to remove ADMIN, but basic edit allowed
      return true;
    }
    if (role === ROLES.MANAGER) {
      return targetRole === ROLES.AGENT;
    }
    return false;
  };

  const canDeleteUser = (target) => {
    if (!user || !target) return false;
    const role = user.role;
    const targetRole = target.role;
    if (String(target.id) === String(user.id)) return false;
    if (targetRole === ROLES.ADMIN) return false;
    if (role === ROLES.ADMIN) {
      return targetRole === ROLES.MANAGER || targetRole === ROLES.AGENT;
    }
    if (role === ROLES.MANAGER) {
      return targetRole === ROLES.AGENT;
    }
    return false;
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    setForm({
      name: "",
      email: "",
      phone: "",
      role: ROLES.MANAGER,
      manager_id: "",
    });
  };

  const handleCreateUser = async () => {
    if (!form.name || !form.email || !form.role) {
      toast.error("Name, email and role are required");
      return;
    }

    const payload = {
      name: form.name,
      email: form.email,
      phone: form.phone || undefined,
      role: form.role,
      manager_id: form.role === ROLES.AGENT && form.manager_id ? form.manager_id : undefined,
    };

    setCreating(true);
    try {
      const response = await createUser(payload);
      if (response.success) {
        toast.success("User created");
        setCreateDialogOpen(false);
        resetForm();
        await loadUsers();
      } else {
        const code = response?.error?.code;
        if (code === "DUPLICATE_EMAIL" || code === "GLOBAL_DUPLICATE_EMAIL") {
          toast.error("Email already exists");
        } else {
          toast.error(response?.error?.message || "Failed to create user");
        }
      }
    } catch (error) {
      const code = error?.response?.data?.error?.code;
      if (code === "DUPLICATE_EMAIL" || code === "GLOBAL_DUPLICATE_EMAIL") {
        toast.error("Email already exists");
      } else {
        const backendMessage = error?.response?.data?.error?.message || "Failed to create user";
        toast.error(backendMessage);
      }
    } finally {
      setCreating(false);
    }
  };
  const handleOpenEdit = (u) => {
    setSelectedUser(u);
    setEditForm({
      name: u.name || "",
      phone: u.phone || "",
      role: u.role || ROLES.AGENT,
      manager_id: u.manager_id ? String(u.manager_id) : "",
      is_active: u.is_active !== false,
    });
    setEditDialogOpen(true);
  };

  const handleEditChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleUpdateUser = async () => {
    if (!selectedUser) return;

    const payload = {
      name: editForm.name,
      phone: editForm.phone || undefined,
      role: editForm.role,
      is_active: editForm.is_active,
      manager_id:
        editForm.role === ROLES.AGENT && editForm.manager_id
          ? editForm.manager_id
          : undefined,
    };

    setEditing(true);
    try {
      const response = await updateUser(selectedUser.id, payload);
      if (response.success) {
        toast.success("User updated");
        setEditDialogOpen(false);
        setSelectedUser(null);
        await loadUsers();
      } else {
        const code = response?.error?.code;
        if (code === "ROLE_CANNOT_MANAGE_TARGET" || code === "INVALID_ROLE_TRANSITION" || code === "CANNOT_DELETE_ADMIN") {
          toast.error(response?.error?.message || "Not allowed to update this user");
        } else {
          toast.error(response?.error?.message || "Failed to update user");
        }
      }
    } catch (error) {
      const code = error?.response?.data?.error?.code;
      const message = error?.response?.data?.error?.message;
      if (code === "ROLE_CANNOT_MANAGE_TARGET" || code === "INVALID_ROLE_TRANSITION" || code === "CANNOT_DELETE_ADMIN") {
        toast.error(message || "Not allowed to update this user");
      } else {
        toast.error(message || "Failed to update user");
      }
    } finally {
      setEditing(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!canDeleteUser(u)) return;
    const confirmed = window.confirm(
      "Are you sure you want to deactivate this user? They will not be able to log in."
    );
    if (!confirmed) return;

    try {
      const response = await deleteUser(u.id);
      if (response.success) {
        toast.success("User deactivated");
        await loadUsers();
      } else {
        const code = response?.error?.code;
        if (code === "CANNOT_DELETE_ADMIN" || code === "ROLE_CANNOT_MANAGE_TARGET") {
          toast.error(response?.error?.message || "Not allowed to delete this user");
        } else {
          toast.error(response?.error?.message || "Failed to delete user");
        }
      }
    } catch (error) {
      const code = error?.response?.data?.error?.code;
      const message = error?.response?.data?.error?.message;
      if (code === "CANNOT_DELETE_ADMIN" || code === "ROLE_CANNOT_MANAGE_TARGET") {
        toast.error(message || "Not allowed to delete this user");
      } else {
        toast.error(message || "Failed to delete user");
      }
    }
  };

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case "ADMIN": return "bg-primary/10 text-primary";
      case "MANAGER": return "bg-secondary/10 text-secondary";
      case "AGENT": return "bg-accent/10 text-accent-foreground";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const totalPages = Math.max(Math.ceil(total / limit), 1);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center justify-between px-6">
            <div className="flex items-center">
              <SidebarTrigger className="mr-4" />
              <h1 className="text-2xl font-bold text-foreground">Users</h1>
            </div>
            {user?.role === ROLES.ADMIN && (
              <Dialog open={createDialogOpen} onOpenChange={(open) => { setCreateDialogOpen(open); if (!open) resetForm(); }}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="w-4 h-4 mr-2" />
                    Add User
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add User</DialogTitle>
                    <DialogDescription>Create a new team member in this tenant.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Name</Label>
                      <Input
                        value={form.name}
                        onChange={(e) => handleChange("name", e.target.value)}
                        placeholder="Full name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input
                        type="email"
                        value={form.email}
                        onChange={(e) => handleChange("email", e.target.value)}
                        placeholder="email@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input
                        value={form.phone}
                        onChange={(e) => handleChange("phone", e.target.value)}
                        placeholder="Optional phone number"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Role</Label>
                      <Select
                        value={form.role}
                        onValueChange={(value) => handleChange("role", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          {allowedRolesForCreator().map((r) => (
                            <SelectItem key={r} value={r}>
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {form.role === ROLES.AGENT && (
                      <div className="space-y-2">
                        <Label>Manager (optional)</Label>
                        <Select
                          value={form.manager_id}
                          onValueChange={(value) => handleChange("manager_id", value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select manager" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.isArray(managers) &&
                              managers.map((m) => (
                                <SelectItem key={m.id} value={String(m.id)}>
                                  {m.name} ({m.email})
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCreateDialogOpen(false);
                        resetForm();
                      }}
                      disabled={creating}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleCreateUser} disabled={creating}>
                      {creating ? "Creating..." : "Create User"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </header>

          <div className="p-6 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Team Members</CardTitle>
                    <CardDescription>Manage users in your organization</CardDescription>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <Select value={roleFilter} onValueChange={(value) => { setRoleFilter(value); setPage(1); }}>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Filter by role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All roles</SelectItem>
                        <SelectItem value={ROLES.ADMIN}>Admin</SelectItem>
                        <SelectItem value={ROLES.MANAGER}>Manager</SelectItem>
                        <SelectItem value={ROLES.AGENT}>Agent</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={activeFilter} onValueChange={(value) => { setActiveFilter(value); setPage(1); }}>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All users</SelectItem>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="relative w-64">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        placeholder="Search users..."
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
                        className="pl-10"
                      />
                    </div>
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
                ) : users.length === 0 ? (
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
                        <TableHead>Phone</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-24 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.name}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>{u.phone || "—"}</TableCell>
                          <TableCell>
                            <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getRoleBadgeColor(u.role)}`}>
                              {u.role}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                              u.is_active ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                            }`}>
                              {u.is_active ? "Active" : "Inactive"}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            {(canEditUser(u) || canDeleteUser(u)) && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  if (canEditUser(u)) handleOpenEdit(u);
                                  else if (canDeleteUser(u)) handleDeleteUser(u);
                                }}
                              >
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            )}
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
      {/* Edit dialog */}
      {selectedUser && (
        <Dialog
          open={editDialogOpen}
          onOpenChange={(open) => {
            setEditDialogOpen(open);
            if (!open) {
              setSelectedUser(null);
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
              <DialogDescription>Update user details.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={editForm.name}
                  onChange={(e) => handleEditChange("name", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={selectedUser.email} disabled />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={editForm.phone}
                  onChange={(e) => handleEditChange("phone", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <Select
                  value={editForm.role}
                  onValueChange={(value) => handleEditChange("role", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {allowedRolesForCreator().map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {editForm.role === ROLES.AGENT && (
                <div className="space-y-2">
                  <Label>Manager (optional)</Label>
                  <Select
                    value={editForm.manager_id}
                    onValueChange={(value) => handleEditChange("manager_id", value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select manager" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.isArray(managers) &&
                        managers.map((m) => (
                          <SelectItem key={m.id} value={String(m.id)}>
                            {m.name} ({m.email})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setEditDialogOpen(false);
                  setSelectedUser(null);
                }}
                disabled={editing}
              >
                Cancel
              </Button>
              <Button onClick={handleUpdateUser} disabled={editing}>
                {editing ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </SidebarProvider>
  );
};

export default Users;
