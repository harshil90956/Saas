import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Upload, Search, Plus, Phone, Mail, MapPin, RefreshCw, Users, Filter } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import useAuthStore from "@/store/authStore";
import {
  fetchLeads,
  uploadLeadsCsv,
  updateLeadStatus,
  assignLeadAgent,
  createLead,
  bulkUpdateLeadStatus,
  bulkAssignAgent,
  bulkDeleteLeads,
} from "@/api/leads";
import { fetchAgents } from "@/api/users";
import { Skeleton } from "@/components/ui/skeleton";
import LoaderCentered from "@/components/LoaderCentered";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

const Leads = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [csvPreviewHeaders, setCsvPreviewHeaders] = useState([]);
  const [csvPreviewRows, setCsvPreviewRows] = useState([]);
  const [csvTotalRows, setCsvTotalRows] = useState(0);
  const [lastImportResult, setLastImportResult] = useState(null);
  const [lastImportedLeads, setLastImportedLeads] = useState([]);
  const [csvErrorSamples, setCsvErrorSamples] = useState([]);
  const [autoAssignAgents, setAutoAssignAgents] = useState(false);
  const [agents, setAgents] = useState([]);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [assigningLeadId, setAssigningLeadId] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [agentFilter, setAgentFilter] = useState("all");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    phone: "",
    email: "",
    source: "",
    budget: "",
    city: "",
    interested_project_id: "",
    assigned_agent_id: "",
  });
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [bulkUpdatingStatus, setBulkUpdatingStatus] = useState(false);
  const [bulkAssigning, setBulkAssigning] = useState(false);
  const [assignSidebarOpen, setAssignSidebarOpen] = useState(false);
  const [importSelectedLeadIds, setImportSelectedLeadIds] = useState([]);
  const [importBulkAssigning, setImportBulkAssigning] = useState(false);
  const [importBulkCount, setImportBulkCount] = useState(0);

  useEffect(() => {
    loadLeads();
    loadAgents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLeads = async () => {
    setLoading(true);
    try {
      const params = {};
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const response = await fetchLeads(params);
      if (response.success) setLeads(response.data || []);
    } catch (error) {
      toast.error("Failed to load leads");
    } finally {
      setLoading(false);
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

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && file.type !== "text/csv") { toast.error("Please upload a CSV file"); return; }
    setSelectedFile(file);

    // reset previous preview / result
    setCsvPreviewHeaders([]);
    setCsvPreviewRows([]);
    setCsvTotalRows(0);
    setLastImportResult(null);
    setLastImportedLeads([]);
    setCsvErrorSamples([]);

    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = String(event.target?.result || "");
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length === 0) return;

      const headers = lines[0].split(",").map((h) => h.trim());
      const rows = lines.slice(1).map((line) => line.split(",").map((c) => c.trim()));

      setCsvPreviewHeaders(headers);
      setCsvPreviewRows(rows.slice(0, 10));
      setCsvTotalRows(rows.length);
    };
    reader.readAsText(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) { toast.error("Please select a file"); return; }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("autoAssign", autoAssignAgents ? "true" : "false");
      const response = await uploadLeadsCsv(formData);
      if (response.success) {
        setLastImportResult({
          inserted: response.inserted,
          failed: response.failed,
          errorCsvUrl: response.errorCsvUrl,
        });
        setLastImportedLeads(Array.isArray(response.insertedLeads) ? response.insertedLeads : []);
        setCsvErrorSamples(Array.isArray(response.errorSamples) ? response.errorSamples : []);
        if (response.failed > 0) {
          toast.success(
            `CSV imported with ${response.inserted} inserted and ${response.failed} failed rows. Fix the errors shown.`,
          );
        } else {
          toast.success("CSV imported successfully");
        }
        loadLeads();

        // Close dialog and clear file/preview so same CSV is not re-imported by mistake
        setUploadDialogOpen(false);
        setSelectedFile(null);
        setCsvPreviewHeaders([]);
        setCsvPreviewRows([]);
        setCsvTotalRows(0);
        setCsvErrorSamples([]);
        setLastImportResult(null);
      } else {
        toast.error(response?.error?.message || "Failed to import CSV");
      }
    } catch (error) {
      const backendMessage = error?.response?.data?.error?.message || "Failed to import CSV";
      toast.error(backendMessage);
    } finally {
      setUploading(false);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      NEW: "bg-primary/10 text-primary",
      CONTACTED: "bg-secondary/10 text-secondary",
      FOLLOW_UP: "bg-warning/10 text-warning",
      SITE_VISIT: "bg-accent/10 text-accent-foreground",
      NEGOTIATION: "bg-info/10 text-info",
      BOOKED: "bg-success/10 text-success",
      LOST: "bg-destructive/10 text-destructive",
    };
    return colors[status] || "bg-muted text-muted-foreground";
  };

  const handleCreateFormChange = (field, value) => {
    setCreateForm((prev) => ({ ...prev, [field]: value }));
  };

  const resetCreateForm = () => {
    setCreateForm({
      name: "",
      phone: "",
      email: "",
      source: "",
      budget: "",
      city: "",
      interested_project_id: "",
      assigned_agent_id: "",
    });
  };

  const handleCreateLead = async () => {
    if (!createForm.name) {
      toast.error("Name is required");
      return;
    }

    setCreating(true);
    try {
      const payload = {
        name: createForm.name,
        phone: createForm.phone || undefined,
        email: createForm.email || undefined,
        source: createForm.source || undefined,
        budget: createForm.budget ? Number(createForm.budget) : undefined,
        city: createForm.city || undefined,
        interested_project_id: createForm.interested_project_id || undefined,
        assigned_agent_id: createForm.assigned_agent_id || undefined,
      };
      const response = await createLead(payload);
      if (response.success) {
        toast.success("Lead created");
        setCreateDialogOpen(false);
        resetCreateForm();
        await loadLeads();
      } else {
        toast.error(response?.error?.message || "Failed to create lead");
      }
    } catch (error) {
      const backendMessage = error?.response?.data?.error?.message || "Failed to create lead";
      toast.error(backendMessage);
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (leadId, newStatus) => {
    setUpdatingStatusId(leadId);
    try {
      const response = await updateLeadStatus(leadId, newStatus);
      if (response.success && response.data) {
        setLeads((prev) => prev.map((l) => (l.id === leadId ? response.data : l)));
        toast.success("Lead status updated");
      } else {
        toast.error(response?.error?.message || "Failed to update status");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to update status";
      toast.error(backendMessage);
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleAssignAgent = async (leadId, agentId) => {
    setAssigningLeadId(leadId);
    try {
      const response = await assignLeadAgent(leadId, agentId);
      if (response.success && response.data) {
        setLeads((prev) => prev.map((l) => (l.id === leadId ? response.data : l)));
        toast.success("Lead assigned to agent");
      } else {
        toast.error(response?.error?.message || "Failed to assign agent");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to assign agent";
      toast.error(backendMessage);
    } finally {
      setAssigningLeadId(null);
    }
  };

  const toggleSelectLead = (leadId) => {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId],
    );
  };

  const toggleSelectAll = () => {
    if (filteredLeads.length === 0) return;
    const allIds = filteredLeads.map((l) => l.id);
    const allSelected = allIds.every((id) => selectedLeadIds.includes(id));
    setSelectedLeadIds(allSelected ? [] : allIds);
  };

  const handleBulkStatusChange = async (newStatus) => {
    if (!newStatus || selectedLeadIds.length === 0) return;
    setBulkUpdatingStatus(true);
    try {
      const response = await bulkUpdateLeadStatus(selectedLeadIds, newStatus);
      if (response.success) {
        toast.success("Lead statuses updated");
        setSelectedLeadIds([]);
        await loadLeads();
      } else {
        toast.error(response?.error?.message || "Failed to update statuses");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to update statuses";
      toast.error(backendMessage);
    } finally {
      setBulkUpdatingStatus(false);
    }
  };

  const handleBulkAssignAgent = async (agentId) => {
    if (!agentId || selectedLeadIds.length === 0) return;
    setBulkAssigning(true);
    try {
      const response = await bulkAssignAgent(selectedLeadIds, agentId);
      if (response.success) {
        toast.success("Leads assigned to agent");
        setSelectedLeadIds([]);
        await loadLeads();
      } else {
        toast.error(response?.error?.message || "Failed to assign leads");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to assign leads";
      toast.error(backendMessage);
    } finally {
      setBulkAssigning(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedLeadIds.length === 0) return;
    const confirmed = window.confirm(
      `Delete ${selectedLeadIds.length} selected lead(s)? This cannot be undone.`,
    );
    if (!confirmed) return;
    try {
      const response = await bulkDeleteLeads(selectedLeadIds);
      if (response.success) {
        toast.success("Selected leads deleted");
        setSelectedLeadIds([]);
        await loadLeads();
      } else {
        toast.error(response?.error?.message || "Failed to delete leads");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to delete leads";
      toast.error(backendMessage);
    }
  };

  const toggleImportSelectLead = (leadId) => {
    setImportSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId],
    );
  };

  const handleImportBulkAssignByCount = async (agentId) => {
    const count = Number(importBulkCount) || 0;
    if (!agentId || count <= 0) return;
    // choose from unassigned leads within lastImportedLeads
    const unassigned = lastImportedLeads.filter((l) => !l.assigned_agent_id);
    if (unassigned.length === 0) {
      toast.error("No unassigned imported leads available");
      return;
    }
    const toAssign = unassigned.slice(0, count).map((l) => l.id);
    if (toAssign.length === 0) {
      toast.error("Nothing to assign");
      return;
    }
    setImportBulkAssigning(true);
    try {
      const response = await bulkAssignAgent(toAssign, agentId);
      if (response.success) {
        toast.success("Imported leads assigned");
        setImportSelectedLeadIds((prev) => prev.filter((id) => !toAssign.includes(id)));
        await loadLeads();
      } else {
        toast.error(response?.error?.message || "Failed to assign leads");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to assign leads";
      toast.error(backendMessage);
    } finally {
      setImportBulkAssigning(false);
    }
  };

  const filteredLeads = leads
    .filter((lead) => {
      if (statusFilter === "all") return true;
      const status = (lead.status || "NEW").toUpperCase();
      const closedSet = new Set(["BOOKED", "LOST"]);
      if (statusFilter === "open") {
        return !closedSet.has(status);
      }
      if (statusFilter === "closed") {
        return closedSet.has(status);
      }
      return status === statusFilter;
    })
    .filter((lead) => {
      if (agentFilter === "all") return true;
      return String(lead.assigned_agent_id || "") === String(agentFilter);
    });

  const anySelected = selectedLeadIds.length > 0;
  const allVisibleSelected =
    filteredLeads.length > 0 &&
    filteredLeads.every((lead) => selectedLeadIds.includes(lead.id));

  // Summary stats for header cards
  const totalLeadsCount = leads.length;
  const closedStatusSet = new Set(["BOOKED", "LOST"]);
  const closedLeadsCount = leads.filter((l) =>
    closedStatusSet.has(String(l.status || "").toUpperCase()),
  ).length;
  const openLeadsCount = totalLeadsCount - closedLeadsCount;
  const unassignedLeadsCount = leads.filter((l) => !l.assigned_agent_id).length;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1 relative">
          {/* Top header */}
          <header className="h-16 border-b bg-white flex items-center justify-between px-6 shadow-sm">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="mr-1" />
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Lead Management</h1>
                <p className="text-xs text-gray-500">View, filter and manage all your CRM leads</p>
              </div>
            </div>
            <div className="flex gap-2">
              {user?.role && (user.role === "ADMIN" || user.role === "MANAGER") &&
                lastImportedLeads.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => setAssignSidebarOpen((prev) => !prev)}
                  >
                    Assign imported leads
                  </Button>
                )}
              <Button variant="outline" onClick={loadLeads} disabled={loading}><RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
              <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
                <DialogTrigger asChild><Button variant="outline"><Upload className="w-4 h-4 mr-2" />Import CSV</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Import Leads from CSV</DialogTitle><DialogDescription>Upload a CSV file with lead information.</DialogDescription></DialogHeader>
                  <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-1">
                    <div className="space-y-2">
                      <Label>CSV File</Label>
                      <Input type="file" accept=".csv" onChange={handleFileChange} />
                      {selectedFile && (
                        <p className="text-sm text-muted-foreground">
                          Selected: {selectedFile.name}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <input
                        id="auto-assign-agents"
                        type="checkbox"
                        className="h-3 w-3"
                        checked={autoAssignAgents}
                        onChange={(e) => setAutoAssignAgents(e.target.checked)}
                      />
                      <Label htmlFor="auto-assign-agents" className="text-xs font-normal">
                        Auto-assign imported leads to available agents in this tenant
                      </Label>
                    </div>

                    {csvPreviewHeaders.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          Previewing first {csvPreviewRows.length} of {csvTotalRows} data rows
                        </p>
                        <div className="border rounded-md overflow-auto">
                          <table className="w-full text-xs">
                            <thead className="bg-muted">
                              <tr>
                                {csvPreviewHeaders.map((h) => (
                                  <th key={h} className="px-2 py-1 text-left font-medium">
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {csvPreviewRows.map((row, idx) => (
                                <tr key={idx} className="border-t">
                                  {csvPreviewHeaders.map((_, colIdx) => (
                                    <td key={colIdx} className="px-2 py-1">
                                      {row[colIdx] ?? ""}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {lastImportResult && (
                      <div className="space-y-1 text-xs border-t pt-3 text-muted-foreground">
                        <p>
                          Inserted: <span className="font-medium text-foreground">{lastImportResult.inserted}</span>
                          {" \u00b7 "}
                          Failed: <span className="font-medium text-foreground">{lastImportResult.failed}</span>
                        </p>
                        {csvErrorSamples.length > 0 && (
                          <div className="space-y-1 mt-1">
                            <p className="text-[11px]">
                              Some rows could not be imported. Fix these rows and re-upload:
                            </p>
                            <ul className="list-disc pl-4 space-y-0.5">
                              {csvErrorSamples.map((err) => (
                                <li key={err.row} className="text-[11px]">
                                  Row {err.row} ({err.name || err.phone || ""}): {err.error}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {lastImportResult.errorCsvUrl && (
                          <a
                            href={lastImportResult.errorCsvUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-primary underline"
                          >
                            Download error CSV
                          </a>
                        )}
                        {Array.isArray(lastImportedLeads) && lastImportedLeads.length > 0 && (
                          <div className="mt-3 space-y-2 border-t pt-3 text-xs">
                            <p className="text-[11px] text-foreground font-medium mb-1">
                              Assign imported leads to agents
                            </p>
                            <div className="border rounded-md max-h-52 overflow-y-auto">
                              <table className="w-full text-[11px]">
                                <thead className="bg-muted/60">
                                  <tr>
                                    <th className="px-2 py-1 text-left font-medium text-slate-600">Name</th>
                                    <th className="px-2 py-1 text-left font-medium text-slate-600">Phone</th>
                                    <th className="px-2 py-1 text-left font-medium text-slate-600">Agent</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {lastImportedLeads.map((lead) => (
                                    <tr key={lead.id} className="border-t">
                                      <td className="px-2 py-1 text-foreground">
                                        {lead.name || "—"}
                                      </td>
                                      <td className="px-2 py-1 text-muted-foreground">
                                        {lead.phone || "—"}
                                      </td>
                                      <td className="px-2 py-1">
                                        {agents.length > 0 ? (
                                          <Select
                                            value={lead.assigned_agent_id || ""}
                                            onValueChange={async (agentId) => {
                                              try {
                                                const res = await assignLeadAgent(lead.id, agentId);
                                                if (res.success && res.data) {
                                                  setLastImportedLeads((prev) =>
                                                    prev.map((l) =>
                                                      l.id === lead.id
                                                        ? { ...l, assigned_agent_id: agentId }
                                                        : l,
                                                    ),
                                                  );
                                                  toast.success("Lead assigned to agent");
                                                } else {
                                                  toast.error(
                                                    res?.error?.message || "Failed to assign agent",
                                                  );
                                                }
                                              } catch (error) {
                                                const backendMessage =
                                                  error?.response?.data?.error?.message ||
                                                  "Failed to assign agent";
                                                toast.error(backendMessage);
                                              }
                                            }}
                                          >
                                            <SelectTrigger className="h-7 text-[11px]">
                                              <SelectValue placeholder="Assign agent" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {agents.map((agent) => (
                                                <SelectItem key={agent.id} value={agent.id}>
                                                  {agent.name} ({agent.email})
                                                </SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        ) : (
                                          <span className="text-muted-foreground">No agents</span>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <p className="text-[10px] text-muted-foreground">
                              These are only the leads created from the last CSV upload.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setUploadDialogOpen(false);
                        setSelectedFile(null);
                        setCsvPreviewHeaders([]);
                        setCsvPreviewRows([]);
                        setCsvTotalRows(0);
                        setLastImportResult(null);
                        setLastImportedLeads([]);
                        setCsvErrorSamples([]);
                        setAutoAssignAgents(false);
                        setImportSelectedLeadIds([]);
                        setImportBulkCount(0);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleUpload} disabled={uploading || !selectedFile}>
                      {uploading ? "Uploading..." : "Upload"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
              <Dialog open={createDialogOpen} onOpenChange={(open) => { setCreateDialogOpen(open); if (!open) resetCreateForm(); }}>
                <DialogTrigger asChild>
                  <Button><Plus className="w-4 h-4 mr-2" />Add Lead</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Lead</DialogTitle>
                    <DialogDescription>Create a new lead.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4 max-h-[70vh] overflow-y-auto pr-2">
                    <div className="space-y-2">
                      <Label>Name</Label>
                      <Input
                        value={createForm.name}
                        onChange={(e) => handleCreateFormChange("name", e.target.value)}
                        placeholder="Lead name"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Phone</Label>
                        <Input
                          value={createForm.phone}
                          onChange={(e) => handleCreateFormChange("phone", e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Email</Label>
                        <Input
                          type="email"
                          value={createForm.email}
                          onChange={(e) => handleCreateFormChange("email", e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Source</Label>
                      <Input
                        value={createForm.source}
                        onChange={(e) => handleCreateFormChange("source", e.target.value)}
                        placeholder="Walk-in, Facebook, Website, etc."
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Budget</Label>
                        <Input
                          type="number"
                          value={createForm.budget}
                          onChange={(e) => handleCreateFormChange("budget", e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>City</Label>
                        <Input
                          value={createForm.city}
                          onChange={(e) => handleCreateFormChange("city", e.target.value)}
                        />
                      </div>
                    </div>
                    {agents.length > 0 && (
                      <div className="space-y-2">
                        <Label>Assigned Agent (optional)</Label>
                        <Select
                          value={createForm.assigned_agent_id}
                          onValueChange={(value) => handleCreateFormChange("assigned_agent_id", value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select agent" />
                          </SelectTrigger>
                          <SelectContent>
                            {agents.map((agent) => (
                              <SelectItem key={agent.id} value={String(agent.id)}>
                                {agent.name} ({agent.email})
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
                        resetCreateForm();
                      }}
                      disabled={creating}
                    >
                      Cancel
                    </Button>
                    <Button onClick={handleCreateLead} disabled={creating}>
                      {creating ? "Creating..." : "Create Lead"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </header>
          <div className="p-6 space-y-6 bg-slate-50/60">
            {/* KPI summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <Card className="border-gray-200 bg-white">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-gray-500">Total Leads</p>
                    <p className="mt-1 text-2xl font-bold text-gray-900">{totalLeadsCount}</p>
                  </div>
                  <Badge variant="outline" className="text-[10px] uppercase tracking-wide">All</Badge>
                </CardContent>
              </Card>
              <Card className="border-gray-200 bg-white">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-emerald-600">Open Leads</p>
                    <p className="mt-1 text-2xl font-bold text-emerald-700">{openLeadsCount}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] text-emerald-700 border-emerald-200 bg-emerald-50"
                  >
                    Active
                  </Badge>
                </CardContent>
              </Card>
              <Card className="border-gray-200 bg-white">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-indigo-600">Closed (Booked/Lost)</p>
                    <p className="mt-1 text-2xl font-bold text-indigo-700">{closedLeadsCount}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] text-indigo-700 border-indigo-200 bg-indigo-50"
                  >
                    Closed
                  </Badge>
                </CardContent>
              </Card>
              <Card className="border-gray-200 bg-white">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-amber-600">Unassigned Leads</p>
                    <p className="mt1 text-2xl font-bold text-amber-700">{unassignedLeadsCount}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] text-amber-700 border-amber-200 bg-amber-50"
                  >
                    Assign
                  </Badge>
                </CardContent>
              </Card>
            </div>

            {/* Filters + bulk actions */}
            <Card className="border-gray-200 bg-white">
              <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-gray-500" />
                  <CardTitle className="text-sm font-semibold text-gray-800">Filters</CardTitle>
                </div>
                <CardDescription className="text-[11px]">
                  Search, filter by status and agent, then apply bulk actions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-4 items-center">
                  <div className="relative max-w-md w-full md:w-80">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      placeholder="Search leads..."
                      className="pl-10"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        // eslint-disable-next-line no-floating-promises
                        loadLeads();
                      }}
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-40">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="open">Open (active)</SelectItem>
                      <SelectItem value="closed">Closed (Booked/Lost)</SelectItem>
                      <SelectItem value="NEW">New</SelectItem>
                      <SelectItem value="CONTACTED">Contacted</SelectItem>
                      <SelectItem value="FOLLOW_UP">Follow Up</SelectItem>
                      <SelectItem value="SITE_VISIT">Site Visit</SelectItem>
                      <SelectItem value="NEGOTIATION">Negotiation</SelectItem>
                      <SelectItem value="BOOKED">Booked</SelectItem>
                      <SelectItem value="LOST">Lost</SelectItem>
                    </SelectContent>
                  </Select>
                  {agents.length > 0 && (
                    <Select value={agentFilter} onValueChange={setAgentFilter}>
                      <SelectTrigger className="w-52">
                        <SelectValue placeholder="Filter by agent" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All agents</SelectItem>
                        {agents.map((agent) => (
                          <SelectItem key={agent.id} value={agent.id}>
                            {agent.name} ({agent.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                {user?.role && (user.role === "ADMIN" || user.role === "MANAGER") && (
                  <div className="flex flex-wrap items-center gap-4 border rounded-md px-4 py-2 bg-slate-50">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                      />
                      <span className="text-sm text-muted-foreground">
                        {anySelected
                          ? `${selectedLeadIds.length} selected`
                          : "Select leads for bulk actions"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Select
                        onValueChange={handleBulkStatusChange}
                        disabled={!anySelected || bulkUpdatingStatus}
                      >
                        <SelectTrigger className="h-8 w-44 text-xs">
                          <SelectValue
                            placeholder={
                              bulkUpdatingStatus ? "Updating..." : "Bulk change status"
                            }
                          />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NEW">New</SelectItem>
                          <SelectItem value="CONTACTED">Contacted</SelectItem>
                          <SelectItem value="FOLLOW_UP">Follow Up</SelectItem>
                          <SelectItem value="SITE_VISIT">Site Visit</SelectItem>
                          <SelectItem value="NEGOTIATION">Negotiation</SelectItem>
                          <SelectItem value="BOOKED">Booked</SelectItem>
                          <SelectItem value="LOST">Lost</SelectItem>
                        </SelectContent>
                      </Select>
                      {agents.length > 0 && (
                        <Select
                          onValueChange={handleBulkAssignAgent}
                          disabled={!anySelected || bulkAssigning}
                        >
                          <SelectTrigger className="h-8 w-48 text-xs">
                            <SelectValue
                              placeholder={
                                bulkAssigning ? "Assigning..." : "Bulk assign agent"
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {agents.map((agent) => (
                              <SelectItem key={agent.id} value={agent.id}>
                                {agent.name} ({agent.email})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={!anySelected}
                        onClick={handleBulkDelete}
                      >
                        Bulk delete
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {loading ? (
              <LoaderCentered message="Loading leads..." />
            ) : filteredLeads.length === 0 ? (
              <div className="text-center py-12 flex flex-col items-center gap-3 text-muted-foreground">
                <Users className="w-10 h-10" />
                <div>
                  <p className="text-sm font-medium text-foreground">No leads found</p>
                  <p className="text-xs text-muted-foreground">
                    Try adjusting your search or status filters, or import leads from CSV.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredLeads.map((lead) => (
                  <Card
                    key={lead.id}
                    className="cursor-pointer border-gray-200 bg-white hover:shadow-md transition-shadow"
                    onClick={() => navigate(`/leads/${lead.id}`)}
                  >
                    <CardContent className="pt-5 pb-4">
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex items-start gap-3">
                          {user?.role && (user.role === "ADMIN" || user.role === "MANAGER") && (
                            <input
                              type="checkbox"
                              className="mt-1 h-4 w-4"
                              checked={selectedLeadIds.includes(lead.id)}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => {
                                e.stopPropagation();
                                toggleSelectLead(lead.id);
                              }}
                            />
                          )}
                          <div>
                          <h3 className="text-lg font-semibold">{lead.name}</h3>
                          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mt-2">
                            <span className="flex items-center gap-1">
                              <Phone className="w-4 h-4" />
                              {lead.phone || "—"}
                            </span>
                            <span className="flex items-center gap-1">
                              <Mail className="w-4 h-4" />
                              {lead.email || "—"}
                            </span>
                            {lead.city && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-4 h-4" />
                                {lead.city}
                              </span>
                            )}
                          </div>
                          {lead.assigned_agent_name && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
                              <Users className="w-3 h-3" />
                              Assigned to {lead.assigned_agent_name}
                            </div>
                          )}
                        </div>
                      </div>
                        <div className="flex flex-col items-end gap-2">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(
                              lead.status
                            )}`}
                          >
                            {lead.status?.replace("_", " ") || "NEW"}
                          </span>
                          <Select
                            defaultValue={lead.status || "NEW"}
                            onValueChange={(value) => handleStatusChange(lead.id, value)}
                            disabled={updatingStatusId === lead.id}
                          >
                            <SelectTrigger className="h-8 w-40 text-xs">
                              <SelectValue placeholder="Change status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NEW">New</SelectItem>
                              <SelectItem value="CONTACTED">Contacted</SelectItem>
                              <SelectItem value="FOLLOW_UP">Follow Up</SelectItem>
                              <SelectItem value="SITE_VISIT">Site Visit</SelectItem>
                              <SelectItem value="NEGOTIATION">Negotiation</SelectItem>
                              <SelectItem value="BOOKED">Booked</SelectItem>
                              <SelectItem value="LOST">Lost</SelectItem>
                            </SelectContent>
                          </Select>
                          {agents.length > 0 && (
                            <Select
                              onValueChange={(value) => handleAssignAgent(lead.id, value)}
                              disabled={assigningLeadId === lead.id}
                            >
                              <SelectTrigger className="h-8 w-40 text-xs">
                                <SelectValue placeholder={
                                  lead.assigned_agent_name
                                    ? `Assigned: ${lead.assigned_agent_name}`
                                    : "Assign agent"
                                } />
                              </SelectTrigger>
                              <SelectContent>
                                {agents.map((agent) => (
                                  <SelectItem key={agent.id} value={agent.id}>
                                    {agent.name} ({agent.email})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
          {user?.role && (user.role === "ADMIN" || user.role === "MANAGER") &&
            assignSidebarOpen &&
            lastImportedLeads.length > 0 && (
              <aside className="absolute top-16 right-0 h-[calc(100%-4rem)] w-80 border-l bg-card shadow-xl flex flex-col">
                <div className="px-4 py-3 border-b flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">Imported leads assignment</p>
                    <p className="text-xs text-muted-foreground">
                      Latest CSV batch: {lastImportedLeads.length} leads
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setAssignSidebarOpen(false)}
                  >
                    Close
                  </button>
                </div>
                <div className="px-4 py-2 border-b space-y-2 text-xs">
                  <p className="text-muted-foreground">
                    Selected {importSelectedLeadIds.length} / {lastImportedLeads.length}
                  </p>
                  {agents.length > 0 && (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Select
                            onValueChange={(agentId) => handleImportBulkAssignByCount(agentId)}
                            disabled={importBulkAssigning}
                          >
                            <SelectTrigger className="h-8 text-xs flex-1">
                              <SelectValue
                                placeholder={
                                  importBulkAssigning
                                    ? "Assigning..."
                                    : "Assign N unassigned to agent"
                                }
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {agents.map((agent) => (
                                <SelectItem key={agent.id} value={agent.id}>
                                  {agent.name} ({agent.email})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            type="number"
                            min={0}
                            className="h-8 w-16 text-xs"
                            value={importBulkCount}
                            onChange={(e) => setImportBulkCount(e.target.value)}
                            placeholder="#"
                          />
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          Uses only unassigned leads from this batch.
                        </p>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Select
                            onValueChange={async (agentId) => {
                              if (!agentId || importSelectedLeadIds.length === 0) return;
                              try {
                                const response = await bulkAssignAgent(
                                  importSelectedLeadIds,
                                  agentId,
                                );
                                if (response.success) {
                                  toast.success("Selected imported leads assigned");
                                  setImportSelectedLeadIds([]);
                                  await loadLeads();
                                } else {
                                  toast.error(
                                    response?.error?.message ||
                                      "Failed to assign selected leads",
                                  );
                                }
                              } catch (error) {
                                const backendMessage =
                                  error?.response?.data?.error?.message ||
                                  "Failed to assign selected leads";
                                toast.error(backendMessage);
                              }
                            }}
                            disabled={importSelectedLeadIds.length === 0}
                          >
                            <SelectTrigger className="h-8 text-xs flex-1">
                              <SelectValue
                                placeholder="Assign selected leads to agent"
                              />
                            </SelectTrigger>
                            <SelectContent>
                              {agents.map((agent) => (
                                <SelectItem key={agent.id} value={agent.id}>
                                  {agent.name} ({agent.email})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          Uses only the leads you checked below.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex-1 overflow-y-auto text-xs">
                  {lastImportedLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="border-b px-3 py-2 flex items-start gap-2"
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-3 w-3"
                        checked={importSelectedLeadIds.includes(lead.id)}
                        onChange={() => toggleImportSelectLead(lead.id)}
                      />
                      <div className="flex-1">
                        <p className="text-xs font-medium text-foreground truncate">
                          {lead.name || "Unnamed lead"}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {lead.phone || lead.email || "No contact"}
                        </p>
                        <div className="mt-1">
                          {agents.length > 0 ? (
                            <Select
                              value={lead.assigned_agent_id || ""}
                              onValueChange={async (agentId) => {
                                try {
                                  const res = await assignLeadAgent(lead.id, agentId);
                                  if (res.success && res.data) {
                                    setLastImportedLeads((prev) =>
                                      prev.map((l) =>
                                        l.id === lead.id
                                          ? { ...l, assigned_agent_id: agentId }
                                          : l,
                                      ),
                                    );
                                    toast.success("Lead assigned to agent");
                                    await loadLeads();
                                  } else {
                                    toast.error(
                                      res?.error?.message || "Failed to assign agent",
                                    );
                                  }
                                } catch (error) {
                                  const backendMessage =
                                    error?.response?.data?.error?.message ||
                                    "Failed to assign agent";
                                  toast.error(backendMessage);
                                }
                              }}
                            >
                              <SelectTrigger className="h-7 text-[11px]">
                                <SelectValue placeholder="Assign agent" />
                              </SelectTrigger>
                              <SelectContent>
                                {agents.map((agent) => (
                                  <SelectItem key={agent.id} value={agent.id}>
                                    {agent.name} ({agent.email})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              No agents
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </aside>
            )}
        </main>
      </div>
    </SidebarProvider>
  );
};

export default Leads;
