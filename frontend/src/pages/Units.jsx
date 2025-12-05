import { useState, useEffect, useCallback } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Home, RefreshCw } from "lucide-react";
import useAuthStore from "@/store/authStore";
import { fetchUnits, createUnit } from "@/api/units";
import { fetchProjects } from "@/api/projects";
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

const getStatusConfig = (status) => {
  switch (status) {
    case "AVAILABLE":
      return {
        label: "Available",
        className: "border-green-500 text-green-600 bg-green-50",
      };
    case "HOLD":
      return {
        label: "On Hold",
        className: "border-yellow-500 text-yellow-600 bg-yellow-50",
      };
    case "BOOKED":
      return {
        label: "Booked",
        className: "border-blue-500 text-blue-600 bg-blue-50",
      };
    case "SOLD":
      return {
        label: "Sold",
        className: "border-red-500 text-red-600 bg-red-50",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        className: "border-gray-400 text-gray-600 bg-gray-50",
      };
    default:
      return {
        label: status || "Unknown",
        className: "border-muted text-muted-foreground",
      };
  }
};

const Units = () => {
  const { user } = useAuthStore();
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [projects, setProjects] = useState([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [form, setForm] = useState({
    project_id: "",
    unit_number: "",
    unit_type: "",
    status: "AVAILABLE",
  });

  const loadUnits = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetchUnits();
      if (response.success) setUnits(response.data || []);
    } catch {
      toast.error("Failed to load units");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const response = await fetchProjects();
      if (response.success) setProjects(response.data || []);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    loadUnits();
    loadProjects();
  }, [loadUnits, loadProjects]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    setForm({
      project_id: "",
      unit_number: "",
      unit_type: "",
      status: "AVAILABLE",
    });
  };

  const handleCreateUnit = async () => {
    if (!form.project_id || !form.unit_number) {
      toast.error("Project and unit no are required");
      return;
    }

    setCreating(true);
    try {
      const payload = {
        project_id: Number(form.project_id) || form.project_id,
        unit_no: form.unit_number,
        type: form.unit_type || undefined,
        status: form.status || undefined,
      };
      const response = await createUnit(payload);
      if (response.success) {
        toast.success("Unit created");
        setCreateDialogOpen(false);
        resetForm();
        await loadUnits();
      } else {
        toast.error(response?.error?.message || "Failed to create unit");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to create unit";
      toast.error(backendMessage);
    } finally {
      setCreating(false);
    }
  };

  const filteredUnits = units.filter((u) =>
    String(u.unit_no || "")
      .toLowerCase()
      .includes(searchQuery.toLowerCase())
  );

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center justify-between px-6">
            <div className="flex items-center">
              <SidebarTrigger className="mr-4" />
              <h1 className="text-2xl font-bold">Unit Inventory</h1>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={loadUnits} disabled={loading}>
                <RefreshCw
                  className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
              <Dialog
                open={createDialogOpen}
                onOpenChange={(open) => {
                  setCreateDialogOpen(open);
                  if (!open) resetForm();
                }}
              >
                <DialogTrigger asChild>
                  <Button>Add New Unit</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Unit</DialogTitle>
                    <DialogDescription>
                      Create a new unit under a project.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-2">
                    <div className="space-y-2">
                      <Label>Project</Label>
                      <Select
                        value={form.project_id}
                        onValueChange={(value) =>
                          handleChange("project_id", value)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select project" />
                        </SelectTrigger>
                        <SelectContent>
                          {projects.map((p) => (
                            <SelectItem key={p.id} value={String(p.id)}>
                              {p.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Unit No</Label>
                      <Input
                        value={form.unit_number}
                        onChange={(e) =>
                          handleChange("unit_number", e.target.value)
                        }
                        placeholder="Unit number"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Type</Label>
                      <Input
                        value={form.unit_type}
                        onChange={(e) =>
                          handleChange("unit_type", e.target.value)
                        }
                        placeholder="e.g. 2BHK, 3BHK"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Status</Label>
                      <Select
                        value={form.status}
                        onValueChange={(value) =>
                          handleChange("status", value)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AVAILABLE">Available</SelectItem>
                          <SelectItem value="HOLD">On Hold</SelectItem>
                          <SelectItem value="BOOKED">Booked</SelectItem>
                          <SelectItem value="SOLD">Sold</SelectItem>
                          <SelectItem value="CANCELLED">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCreateDialogOpen(false);
                      }}
                      disabled={creating}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleCreateUnit} disabled={creating}>
                      {creating ? "Creating..." : "Create Unit"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </header>

          <div className="p-6 space-y-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search by unit no..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {loading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-48 w-full" />
                ))}
              </div>
            ) : filteredUnits.length === 0 ? (
              <p className="text-center text-muted-foreground py-12">
                No units found
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredUnits.map((unit) => {
                  const statusConfig = getStatusConfig(unit.status);
                  return (
                    <Card
                      key={unit.id}
                      className="hover:shadow-lg transition-shadow"
                    >
                      <CardContent className="pt-6 space-y-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                              <Home className="w-6 h-6 text-primary" />
                            </div>
                            <div>
                              <h3 className="font-bold text-lg">
                                {unit.unit_no || "—"}
                              </h3>
                              <p className="text-sm text-muted-foreground">
                                {unit.type || "—"}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant="outline"
                            className={statusConfig.className}
                          >
                            {statusConfig.label}
                          </Badge>
                        </div>
                        <div className="text-sm">
                          <span className="text-muted-foreground">Price: </span>
                          <span className="text-xl font-bold">
                            {unit.price
                              ? `₹${unit.price.toLocaleString()}`
                              : "—"}
                          </span>
                        </div>
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => {
                            setSelectedUnit(unit);
                            setDetailsOpen(true);
                          }}
                        >
                          View Details
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {selectedUnit && (
            <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Unit {selectedUnit.unit_no}</DialogTitle>
                  <DialogDescription>
                    {selectedUnit.type || "Unit details"}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium">Type: </span>
                    <span>{selectedUnit.type || "—"}</span>
                  </div>
                  <div>
                    <span className="font-medium">Price: </span>
                    <span>
                      {selectedUnit.price
                        ? `₹${selectedUnit.price.toLocaleString()}`
                        : "—"}
                    </span>
                  </div>
                  {selectedUnit.status && (
                    <div>
                      <span className="font-medium">Status: </span>
                      <span>{getStatusConfig(selectedUnit.status).label}</span>
                    </div>
                  )}
                  {selectedUnit.facing && (
                    <div>
                      <span className="font-medium">Facing: </span>
                      <span>{selectedUnit.facing}</span>
                    </div>
                  )}
                  {(selectedUnit.floor || selectedUnit.tower) && (
                    <div>
                      <span className="font-medium">Tower/Floor: </span>
                      <span>
                        {selectedUnit.tower || "—"} /{" "}
                        {selectedUnit.floor || "—"}
                      </span>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </main>
      </div>
    </SidebarProvider>
  );
};

export default Units;
