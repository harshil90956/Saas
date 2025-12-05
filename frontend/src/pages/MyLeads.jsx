import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Users, Search, Phone, Mail } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import useAuthStore from "@/store/authStore";
import { fetchMyLeads, getLeadActivities, createLeadActivity } from "@/api/leads";
import { Skeleton } from "@/components/ui/skeleton";
import LoaderCentered from "@/components/LoaderCentered";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const statusOptions = [
  { value: "all", label: "All Status" },
  { value: "NEW", label: "New" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "FOLLOW_UP", label: "Follow Up" },
  { value: "SITE_VISIT", label: "Site Visit" },
  { value: "NEGOTIATION", label: "Negotiation" },
  { value: "BOOKED", label: "Booked" },
  { value: "LOST", label: "Lost" },
];

const MyLeads = () => {
  const { user } = useAuthStore();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedLead, setSelectedLead] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activities, setActivities] = useState([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [creatingActivity, setCreatingActivity] = useState(false);
  const [activityForm, setActivityForm] = useState({
    type: "CALL",
    note: "",
    follow_up_at: "",
  });

  useEffect(() => {
    loadLeads();
  }, [statusFilter]);

  const loadLeads = async () => {
    setLoading(true);
    try {
      const params = statusFilter !== "all" ? { status: statusFilter } : {};
      const response = await fetchMyLeads(params);
      if (response.success) {
        setLeads(response.data || []);
      }
    } catch (error) {
      console.error("Failed to load leads:", error);
      toast.error("Failed to load your leads");
    } finally {
      setLoading(false);
    }
  };

  const filteredLeads = leads.filter((lead) =>
    lead.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    lead.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    lead.phone?.includes(searchTerm)
  );

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "NEW": return "bg-primary/10 text-primary";
      case "CONTACTED": return "bg-secondary/10 text-secondary";
      case "FOLLOW_UP": return "bg-warning/10 text-warning";
      case "SITE_VISIT": return "bg-accent/10 text-accent-foreground";
      case "NEGOTIATION": return "bg-info/10 text-info";
      case "BOOKED": return "bg-success/10 text-success";
      case "LOST": return "bg-destructive/10 text-destructive";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const handleOpenLead = async (lead) => {
    setSelectedLead(lead);
    setDrawerOpen(true);
    setActivitiesLoading(true);
    try {
      const response = await getLeadActivities(lead.id);
      if (response.success) {
        setActivities(response.data || []);
      }
    } catch (error) {
      console.error("Failed to load activities:", error);
      toast.error("Failed to load lead activities");
    } finally {
      setActivitiesLoading(false);
    }
  };

  const handleActivityFormChange = (field, value) => {
    setActivityForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCreateActivity = async () => {
    if (!selectedLead) return;
    if (!activityForm.type) {
      toast.error("Activity type is required");
      return;
    }
    setCreatingActivity(true);
    try {
      const payload = {
        type: activityForm.type,
        note: activityForm.note || undefined,
        follow_up_at: activityForm.follow_up_at || undefined,
      };
      const response = await createLeadActivity(selectedLead.id, payload);
      if (response.success) {
        setActivityForm({ type: "CALL", note: "", follow_up_at: "" });
        const activitiesRes = await getLeadActivities(selectedLead.id);
        if (activitiesRes.success) {
          setActivities(activitiesRes.data || []);
        }
        toast.success("Activity added");
      } else {
        toast.error(response?.error?.message || "Failed to add activity");
      }
    } catch (error) {
      console.error("Failed to add activity:", error);
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to add activity";
      toast.error(backendMessage);
    } finally {
      setCreatingActivity(false);
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center px-6">
            <SidebarTrigger className="mr-4" />
            <h1 className="text-2xl font-bold text-foreground">My Leads</h1>
          </header>

          <div className="p-6 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div>
                    <CardTitle>Assigned Leads</CardTitle>
                    <CardDescription>Leads assigned to you</CardDescription>
                  </div>
                  <div className="flex items-center gap-4">
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Filter by status" />
                      </SelectTrigger>
                      <SelectContent>
                        {statusOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="relative w-64">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        placeholder="Search leads..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <LoaderCentered message="Loading your leads..." />
                ) : filteredLeads.length === 0 ? (
                  <div className="text-center py-12">
                    <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No leads assigned to you</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Contact</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Budget</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-12"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLeads.map((lead) => (
                        <TableRow
                          key={lead.id}
                          className="cursor-pointer"
                          onClick={() => handleOpenLead(lead)}
                        >
                          <TableCell className="font-medium">{lead.name}</TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <div className="flex items-center gap-1 text-sm">
                                <Phone className="w-3 h-3" />
                                {lead.phone || "—"}
                              </div>
                              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                <Mail className="w-3 h-3" />
                                {lead.email || "—"}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{lead.source || "—"}</TableCell>
                          <TableCell>{lead.budget ? `₹${lead.budget.toLocaleString()}` : "—"}</TableCell>
                          <TableCell>
                            <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(lead.status)}`}>
                              {lead.status?.replace("_", " ") || "—"}
                            </span>
                          </TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
      {selectedLead && (
        <Sheet
          open={drawerOpen}
          onOpenChange={(open) => {
            setDrawerOpen(open);
            if (!open) {
              setSelectedLead(null);
              setActivities([]);
            }
          }}
        >
          <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
            <SheetHeader>
              <SheetTitle>{selectedLead.name || "Lead details"}</SheetTitle>
              <SheetDescription>
                {selectedLead.email || selectedLead.phone || "Assigned lead"}
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4 space-y-6">
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Contact</p>
                    <p className="text-muted-foreground text-xs">
                      {selectedLead.phone || "No phone"}
                      {selectedLead.email ? ` • ${selectedLead.email}` : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(
                      selectedLead.status
                    )}`}
                  >
                    {selectedLead.status?.replace("_", " ") || "NEW"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {selectedLead.city && <span>City: {selectedLead.city}</span>}
                  {selectedLead.source && <span>Source: {selectedLead.source}</span>}
                  {selectedLead.budget && (
                    <span>Budget: ₹{selectedLead.budget.toLocaleString()}</span>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">Activity timeline</h3>
                </div>
                {activitiesLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : activities.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No activities yet.</p>
                ) : (
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {activities.map((act) => (
                      <div key={act.id} className="border rounded-md p-2 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{act.action}</span>
                          <span className="text-muted-foreground">
                            {act.created_at
                              ? new Date(act.created_at).toLocaleString()
                              : ""}
                          </span>
                        </div>
                        {act.note && <p className="whitespace-pre-wrap">{act.note}</p>}
                        {act.followup_time && (
                          <p className="text-muted-foreground">
                            Next follow-up: {new Date(act.followup_time).toLocaleString()}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t pt-4">
                <h3 className="font-semibold text-sm">Add activity</h3>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <Select
                    value={activityForm.type}
                    onValueChange={(value) => handleActivityFormChange("type", value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CALL">Call</SelectItem>
                      <SelectItem value="NOTE">Note</SelectItem>
                      <SelectItem value="MEETING">Meeting</SelectItem>
                      <SelectItem value="SITE_VISIT">Site visit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Note</Label>
                  <Textarea
                    value={activityForm.note}
                    onChange={(e) => handleActivityFormChange("note", e.target.value)}
                    placeholder="What happened?"
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Next follow-up (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={activityForm.follow_up_at}
                    onChange={(e) => handleActivityFormChange("follow_up_at", e.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <Button size="sm" onClick={handleCreateActivity} disabled={creatingActivity}>
                    {creatingActivity ? "Saving..." : "Add Activity"}
                  </Button>
                </div>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      )}
    </SidebarProvider>
  );
};

export default MyLeads;
