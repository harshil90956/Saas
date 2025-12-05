import { useState, useEffect } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Building, MapPin, Plus, Search, RefreshCw } from "lucide-react";
import useAuthStore from "@/store/authStore";
import { fetchProjects, createProject } from "@/api/projects";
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

const Projects = () => {
  const { user } = useAuthStore();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: "", type: "RESIDENTIAL", location: "" });
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);

  useEffect(() => { loadProjects(); }, []);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const response = await fetchProjects();
      if (response.success) setProjects(response.data || []);
    } catch (error) {
      toast.error("Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    setForm({ name: "", type: "RESIDENTIAL", location: "" });
  };

  const handleCreateProject = async () => {
    if (!form.name || !form.type) {
      toast.error("Name and type are required");
      return;
    }

    setCreating(true);
    try {
      const response = await createProject({
        name: form.name,
        type: form.type,
        location: form.location || undefined,
      });
      if (response.success) {
        toast.success("Project created");
        setCreateDialogOpen(false);
        resetForm();
        await loadProjects();
      } else {
        toast.error(response?.error?.message || "Failed to create project");
      }
    } catch (error) {
      const backendMessage = error?.response?.data?.error?.message || "Failed to create project";
      toast.error(backendMessage);
    } finally {
      setCreating(false);
    }
  };

  const getStatusColor = (status) => ({ ACTIVE: "bg-success/10 text-success", UPCOMING: "bg-primary/10 text-primary", COMPLETED: "bg-muted text-muted-foreground" }[status] || "bg-muted text-muted-foreground");
  const filteredProjects = projects.filter(p => p.name?.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center justify-between px-6">
            <div className="flex items-center"><SidebarTrigger className="mr-4" /><h1 className="text-2xl font-bold">Projects</h1></div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={loadProjects} disabled={loading}><RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
              <Dialog open={createDialogOpen} onOpenChange={(open) => { setCreateDialogOpen(open); if (!open) resetForm(); }}>
                <DialogTrigger asChild>
                  <Button><Plus className="w-4 h-4 mr-2" />New Project</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>New Project</DialogTitle>
                    <DialogDescription>Create a new project in this tenant.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Name</Label>
                      <Input
                        value={form.name}
                        onChange={(e) => handleChange("name", e.target.value)}
                        placeholder="Project name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Type</Label>
                      <Select
                        value={form.type}
                        onValueChange={(value) => handleChange("type", value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="RESIDENTIAL">Residential</SelectItem>
                          <SelectItem value="COMMERCIAL">Commercial</SelectItem>
                          <SelectItem value="INDUSTRIAL">Industrial</SelectItem>
                          <SelectItem value="MIXED">Mixed Use</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Location</Label>
                      <Input
                        value={form.location}
                        onChange={(e) => handleChange("location", e.target.value)}
                        placeholder="City / Area"
                      />
                    </div>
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
                    <Button onClick={handleCreateProject} disabled={creating}>
                      {creating ? "Creating..." : "Create Project"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </header>
          <div className="p-6 space-y-6">
            <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" /><Input placeholder="Search projects..." className="pl-10" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} /></div>
            {loading ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-64 w-full" />)}</div>
            ) : filteredProjects.length === 0 ? (
              <p className="text-center text-muted-foreground py-12">No projects found</p>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredProjects.map((project) => (
                  <Card key={project.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Building className="w-6 h-6 text-primary" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">{project.name}</CardTitle>
                            <CardDescription>{project.type || "RESIDENTIAL"}</CardDescription>
                          </div>
                        </div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(project.status)}`}>
                          {project.status || "ACTIVE"}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                        <MapPin className="w-4 h-4" />
                        <span>{project.location || "—"}</span>
                      </div>
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          setSelectedProject(project);
                          setDetailsOpen(true);
                        }}
                      >
                        View Details
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
          {selectedProject && (
            <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{selectedProject.name}</DialogTitle>
                  <DialogDescription>
                    {selectedProject.type || "RESIDENTIAL"} project details
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium">Type: </span>
                    <span>{selectedProject.type || "RESIDENTIAL"}</span>
                  </div>
                  <div>
                    <span className="font-medium">Location: </span>
                    <span>{selectedProject.location || "—"}</span>
                  </div>
                  <div>
                    <span className="font-medium">Status: </span>
                    <span>{selectedProject.status || "ACTIVE"}</span>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </main>
      </div>
    </SidebarProvider>
  );
};

export default Projects;
