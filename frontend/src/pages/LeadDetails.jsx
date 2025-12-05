import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import LoaderCentered from "@/components/LoaderCentered";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Users, Phone, Mail, MapPin, Clock, Activity } from "lucide-react";
import useAuthStore from "@/store/authStore";
import {
  fetchLeadById,
  updateLeadStatus,
  assignLeadAgent,
  createLeadActivity,
  getLeadActivities,
  getLeadTags,
  addLeadTag,
  removeLeadTag,
  getLeadNotes,
  addLeadNote,
} from "@/api/leads";
import { fetchAgents } from "@/api/users";
import { toast } from "sonner";

const statusOptions = [
  "NEW",
  "CONTACTED",
  "FOLLOW_UP",
  "SITE_VISIT",
  "NEGOTIATION",
  "BOOKED",
  "LOST",
];

const activityTypes = ["CALL", "MEETING", "NOTE", "SITE_VISIT"];

const LeadDetails = () => {
  const { id } = useParams();
  const { user } = useAuthStore();

  const [lead, setLead] = useState(null);
  const [loadingLead, setLoadingLead] = useState(true);
  const [activities, setActivities] = useState([]);
  const [loadingActivities, setLoadingActivities] = useState(true);
  const [tags, setTags] = useState([]);
  const [loadingTags, setLoadingTags] = useState(true);
  const [newTag, setNewTag] = useState("");
  const [addingTag, setAddingTag] = useState(false);
  const [notes, setNotes] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [noteVisibility, setNoteVisibility] = useState("PRIVATE");
  const [addingNote, setAddingNote] = useState(false);
  const [agents, setAgents] = useState([]);
  const [assigning, setAssigning] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [creatingActivity, setCreatingActivity] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState("UNASSIGNED");
  const [activityType, setActivityType] = useState("CALL");
  const [activityNote, setActivityNote] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");

  useEffect(() => {
    loadLead();
    loadActivities();
    loadTags();
    loadNotes();
    loadAgents();
  }, [id]);

  const loadLead = async () => {
    setLoadingLead(true);
    try {
      const response = await fetchLeadById(id);
      if (response.success && response.data) {
        setLead(response.data);
        setSelectedStatus(response.data.status || "NEW");
        if (response.data.assigned_agent_id) {
          setSelectedAgentId(response.data.assigned_agent_id);
        } else {
          setSelectedAgentId("UNASSIGNED");
        }
      }
    } catch (error) {
      toast.error("Failed to load lead");
    } finally {
      setLoadingLead(false);
    }
  };

  const renderActivityTitle = (activity) => {
    const action = activity.action || activity.type;
    const meta = activity.meta || {};

    switch (action) {
      case "LEAD_CREATED":
        return "Lead created";
      case "LEAD_UPDATED":
        return "Lead details updated";
      case "LEAD_STATUS_CHANGED": {
        const from = meta.from || meta.old_status;
        const to = meta.to || meta.new_status || activity.status;
        if (from && to) return `Status changed: ${from} → ${to}`;
        if (to) return `Status changed to ${to}`;
        return "Status changed";
      }
      case "LEAD_ASSIGNED_AGENT_CHANGED": {
        const from = meta.from_agent_name || meta.from_agent_id;
        const to = meta.to_agent_name || meta.to_agent_id;
        if (from && to) return `Assignment: ${from} → ${to}`;
        if (to) return `Assigned to ${to}`;
        return "Assignment changed";
      }
      case "LEAD_NOTE_ADDED":
        return "Note added";
      case "LEAD_TAGS_UPDATED":
        return "Tags updated";
      case "CALL":
        return "Call logged";
      case "MEETING":
        return "Meeting logged";
      case "SITE_VISIT":
        return "Site visit logged";
      case "FOLLOW_UP":
        return "Follow up";
      default:
        return action || "Activity";
    }
  };

  const loadActivities = async () => {
    setLoadingActivities(true);
    try {
      const response = await getLeadActivities(id);
      if (response.success) {
        setActivities(response.data || []);
      }
    } catch (error) {
      toast.error("Failed to load activities");
    } finally {
      setLoadingActivities(false);
    }
  };

  const loadTags = async () => {
    setLoadingTags(true);
    try {
      const response = await getLeadTags(id);
      if (response.success) {
        setTags(response.data || []);
      }
    } catch (error) {
      toast.error("Failed to load tags");
    } finally {
      setLoadingTags(false);
    }
  };

  const loadNotes = async () => {
    setLoadingNotes(true);
    try {
      const response = await getLeadNotes(id);
      if (response.success) {
        setNotes(response.data || []);
      }
    } catch (error) {
      toast.error("Failed to load notes");
    } finally {
      setLoadingNotes(false);
    }
  };

  const loadAgents = async () => {
    try {
      const response = await fetchAgents();
      if (response.success) {
        const rows = response.data?.rows || response.data || [];
        setAgents(rows);
      }
    } catch (error) {
      // non-fatal
    }
  };

  const handleStatusUpdate = async () => {
    if (!selectedStatus || !lead) return;
    setUpdatingStatus(true);
    try {
      const response = await updateLeadStatus(id, selectedStatus);
      if (response.success && response.data) {
        setLead(response.data);
        toast.success("Lead status updated");
      } else {
        toast.error(response?.error?.message || "Failed to update status");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to update status";
      toast.error(backendMessage);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAssignAgent = async () => {
    if (!selectedAgentId || selectedAgentId === "UNASSIGNED" || !lead) return;
    setAssigning(true);
    try {
      const response = await assignLeadAgent(id, selectedAgentId);
      if (response.success && response.data) {
        setLead(response.data);
        toast.success("Lead assigned to agent");
      } else {
        toast.error(response?.error?.message || "Failed to assign agent");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to assign agent";
      toast.error(backendMessage);
    } finally {
      setAssigning(false);
    }
  };

  const handleCreateActivity = async (e) => {
    e.preventDefault();
    if (!activityType) {
      toast.error("Activity type is required");
      return;
    }
    setCreatingActivity(true);
    try {
      const payload = {
        type: activityType,
        note: activityNote || undefined,
        follow_up_at: followUpAt || undefined,
      };
      const response = await createLeadActivity(id, payload);
      if (response.success && response.data) {
        setActivityNote("");
        setFollowUpAt("");
        await loadActivities();
        toast.success("Activity added");
      } else {
        toast.error(response?.error?.message || "Failed to add activity");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to add activity";
      toast.error(backendMessage);
    } finally {
      setCreatingActivity(false);
    }
  };

  const handleAddTag = async () => {
    const value = newTag.trim();
    if (!value) return;
    setAddingTag(true);
    try {
      const response = await addLeadTag(id, value);
      if (response.success && response.data) {
        setNewTag("");
        await loadTags();
      } else {
        toast.error(response?.error?.message || "Failed to add tag");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to add tag";
      toast.error(backendMessage);
    } finally {
      setAddingTag(false);
    }
  };

  const handleRemoveTag = async (tagId) => {
    try {
      const response = await removeLeadTag(id, tagId);
      if (response.success) {
        setTags((prev) => prev.filter((t) => t.id !== tagId));
      } else {
        toast.error(response?.error?.message || "Failed to remove tag");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to remove tag";
      toast.error(backendMessage);
    }
  };

  const handleAddNote = async () => {
    const value = noteText.trim();
    if (!value) {
      toast.error("Note is required");
      return;
    }

    setAddingNote(true);
    try {
      const payload = {
        note: value,
        visibility:
          user?.role === "ADMIN" || user?.role === "MANAGER"
            ? noteVisibility
            : "PRIVATE",
      };
      const response = await addLeadNote(id, payload);
      if (response.success && response.data) {
        setNoteText("");
        await loadNotes();
        toast.success("Note added");
      } else {
        toast.error(response?.error?.message || "Failed to add note");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to add note";
      toast.error(backendMessage);
    } finally {
      setAddingNote(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case "NEW":
        return "bg-primary/10 text-primary";
      case "CONTACTED":
        return "bg-secondary/10 text-secondary";
      case "FOLLOW_UP":
        return "bg-warning/10 text-warning";
      case "SITE_VISIT":
        return "bg-accent/10 text-accent-foreground";
      case "NEGOTIATION":
        return "bg-info/10 text-info";
      case "BOOKED":
        return "bg-success/10 text-success";
      case "LOST":
        return "bg-destructive/10 text-destructive";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center px-6">
            <SidebarTrigger className="mr-4" />
            <h1 className="text-2xl font-bold text-foreground">Lead Details</h1>
          </header>

          <div className="p-6 space-y-6">
            {loadingLead && !lead ? (
              <LoaderCentered message="Loading lead details..." />
            ) : null}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2">
                <CardHeader>
                  {loadingLead && !lead ? (
                    <Skeleton className="h-10 w-40" />
                  ) : lead ? (
                    <>
                      <CardTitle className="flex items-center gap-2">
                        <Users className="w-5 h-5 text-primary" />
                        {lead.name}
                      </CardTitle>
                      <CardDescription>
                        {lead.source || "Lead"} • {lead.city || "Unknown city"}
                      </CardDescription>
                    </>
                  ) : null}
                </CardHeader>
                <CardContent className="space-y-4">
                  {loadingLead || !lead ? (
                    <LoaderCentered message="Loading lead details..." />
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2 text-sm">
                          <p className="font-medium">Contact</p>
                          <p className="flex items-center gap-2 text-muted-foreground">
                            <Phone className="w-4 h-4" />
                            {lead.phone || "—"}
                          </p>
                          <p className="flex items-center gap-2 text-muted-foreground">
                            <Mail className="w-4 h-4" />
                            {lead.email || "—"}
                          </p>
                        </div>
                        <div className="space-y-2 text-sm">
                          <p className="font-medium">Details</p>
                          <p className="flex items-center gap-2 text-muted-foreground">
                            <MapPin className="w-4 h-4" />
                            {lead.city || "—"}
                          </p>
                          <p className="text-muted-foreground">
                            Budget: {lead.budget ? `₹${lead.budget.toLocaleString()}` : "—"}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-2 text-sm">
                        <p className="font-medium">Tags</p>
                        {loadingTags ? (
                          <div className="flex gap-2">
                            <Skeleton className="h-6 w-16" />
                            <Skeleton className="h-6 w-20" />
                          </div>
                        ) : tags.length === 0 ? (
                          <p className="text-muted-foreground text-xs">No tags added</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {tags.map((tag) => (
                              <Badge
                                key={tag.id}
                                variant="outline"
                                className="flex items-center gap-1 cursor-pointer"
                                onClick={() => handleRemoveTag(tag.id)}
                              >
                                {tag.name}
                                <span className="text-xs text-muted-foreground">×</span>
                              </Badge>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center gap-2 mt-2">
                          <Input
                            placeholder="Add tag"
                            value={newTag}
                            onChange={(e) => setNewTag(e.target.value)}
                            className="max-w-xs"
                          />
                          <Button
                            size="sm"
                            onClick={handleAddTag}
                            disabled={addingTag || !newTag.trim()}
                          >
                            {addingTag ? "Adding..." : "Add"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Pipeline & Assignment</CardTitle>
                  <CardDescription>Manage status and ownership</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <div className="flex items-center gap-2">
                      <Select
                        value={selectedStatus}
                        onValueChange={setSelectedStatus}
                        disabled={updatingStatus || loadingLead}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.map((st) => (
                            <SelectItem key={st} value={st}>
                              {st.replace("_", " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        onClick={handleStatusUpdate}
                        disabled={updatingStatus || loadingLead}
                      >
                        {updatingStatus ? "Updating..." : "Update"}
                      </Button>
                    </div>
                    {lead && (
                      <Badge className={getStatusBadgeClass(lead.status)}>
                        {lead.status?.replace("_", " ") || "NEW"}
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Assigned Agent</Label>
                    <div className="flex items-center gap-2">
                      <Select
                        value={selectedAgentId}
                        onValueChange={setSelectedAgentId}
                        disabled={assigning || loadingLead}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select agent" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                          {Array.isArray(agents) &&
                            agents.map((agent) => (
                              <SelectItem key={agent.id} value={agent.id}>
                                {agent.name} ({agent.email})
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        onClick={handleAssignAgent}
                        disabled={assigning || selectedAgentId === "UNASSIGNED"}
                      >
                        {assigning ? "Assigning..." : "Assign"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Activity Timeline</CardTitle>
                  <CardDescription>Calls, meetings, notes, and follow-ups</CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingActivities ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : activities.length === 0 ? (
                    <p className="text-muted-foreground text-center py-6">
                      No activities yet. Log your first interaction.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {activities.map((activity) => (
                        <div
                          key={activity.id}
                          className="flex items-start gap-3 p-3 rounded-lg border"
                        >
                          <div className="mt-1">
                            <Activity className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 space-y-1 text-sm">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline">
                                  {renderActivityTitle(activity)}
                                </Badge>
                                {activity.user_name && (
                                  <span className="text-[11px] text-muted-foreground">
                                    {activity.user_name}
                                    {activity.user_role
                                      ? ` (${activity.user_role})`
                                      : ""}
                                  </span>
                                )}
                                {activity.followup_time && (
                                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <Clock className="w-3 h-3" />
                                    Next: {new Date(activity.followup_time).toLocaleString()}
                                  </span>
                                )}
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {activity.created_at
                                  ? new Date(activity.created_at).toLocaleString()
                                  : ""}
                              </span>
                            </div>
                            {activity.note && (
                              <p className="text-sm text-foreground">{activity.note}</p>
                            )}
                            {activity.meta && activity.meta.note && !activity.note && (
                              <p className="text-sm text-foreground">{activity.meta.note}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Add Activity</CardTitle>
                    <CardDescription>Log your latest touchpoint</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleCreateActivity} className="space-y-4">
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Select
                          value={activityType}
                          onValueChange={setActivityType}
                          disabled={creatingActivity}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {activityTypes.map((t) => (
                              <SelectItem key={t} value={t}>
                                {t.replace("_", " ")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="activity-note">Note</Label>
                        <Textarea
                          id="activity-note"
                          value={activityNote}
                          onChange={(e) => setActivityNote(e.target.value)}
                          placeholder="Spoke to client about budget and preferences..."
                          rows={3}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="followup">Next follow-up (optional)</Label>
                        <Input
                          id="followup"
                          type="datetime-local"
                          value={followUpAt}
                          onChange={(e) => setFollowUpAt(e.target.value)}
                        />
                      </div>
                      <Button type="submit" className="w-full" disabled={creatingActivity}>
                        {creatingActivity ? "Adding..." : "Add Activity"}
                      </Button>
                    </form>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Notes</CardTitle>
                    <CardDescription>
                      Internal notes about this lead
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {loadingNotes ? (
                      <div className="space-y-2">
                        {[1, 2].map((i) => (
                          <Skeleton key={i} className="h-12 w-full" />
                        ))}
                      </div>
                    ) : notes.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No notes yet. Add your first note.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {notes.map((note) => (
                          <div
                            key={note.id}
                            className="border rounded-md p-2 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline">
                                  {note.visibility === "PUBLIC" ? "Public" : "Private"}
                                </Badge>
                                {note.created_by_name && (
                                  <span className="text-[11px] text-muted-foreground">
                                    {note.created_by_name}
                                    {note.created_by_role
                                      ? ` (${note.created_by_role})`
                                      : ""}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-muted-foreground">
                                {note.created_at
                                  ? new Date(note.created_at).toLocaleString()
                                  : ""}
                              </span>
                            </div>
                            <p className="whitespace-pre-wrap text-foreground">
                              {note.note}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2 border-t pt-3">
                      <Label>Add note</Label>
                      {user?.role === "ADMIN" || user?.role === "MANAGER" ? (
                        <Select
                          value={noteVisibility}
                          onValueChange={setNoteVisibility}
                          disabled={addingNote}
                        >
                          <SelectTrigger className="h-8 w-32 text-xs mb-2">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PUBLIC">Public</SelectItem>
                            <SelectItem value="PRIVATE">Private</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-[10px] text-muted-foreground mb-1">
                          Notes you add are private to you.
                        </p>
                      )}
                      <Textarea
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Add an internal note about this lead..."
                        rows={3}
                      />
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          onClick={handleAddNote}
                          disabled={addingNote || !noteText.trim()}
                        >
                          {addingNote ? "Saving..." : "Add Note"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default LeadDetails;
