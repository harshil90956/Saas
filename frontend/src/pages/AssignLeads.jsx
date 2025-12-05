import { useEffect, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { Users, Search } from "lucide-react";
import { fetchLeads, bulkAssignAgent, bulkUnassignAgent } from "@/api/leads";
import { fetchAgents } from "@/api/users";
import LoaderCentered from "@/components/LoaderCentered";
import { toast } from "sonner";
import useAuthStore from "@/store/authStore";

const AssignLeads = () => {
  const { user } = useAuthStore();
  const [leads, setLeads] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [search, setSearch] = useState("");
  const [bulkCount, setBulkCount] = useState(0);
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [summaryAgentId, setSummaryAgentId] = useState("");
  const [summarySelectedLeadIds, setSummarySelectedLeadIds] = useState([]);
  const [unassigning, setUnassigning] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line no-floating-promises
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [leadsRes, agentsRes] = await Promise.all([
        fetchLeads({}),
        fetchAgents(),
      ]);
      if (leadsRes.success) setLeads(leadsRes.data || []);
      if (agentsRes.success) {
        const rows = agentsRes.data?.rows || agentsRes.data || [];
        setAgents(rows);
      }
    } catch (error) {
      toast.error("Failed to load data for assignment");
    } finally {
      setLoading(false);
    }
  };

  const toggleSummaryLead = (id) => {
    setSummarySelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const filteredLeads = leads
    .filter((l) => !l.assigned_agent_id) // only unassigned leads shown on this board
    .filter((l) => {
      if (!search.trim()) return true;
      const term = search.trim().toLowerCase();
      return (
        (l.name || "").toLowerCase().includes(term) ||
        (l.phone || "").toLowerCase().includes(term) ||
        (l.email || "").toLowerCase().includes(term)
      );
    });

  const toggleLead = (id) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleAllVisible = () => {
    if (filteredLeads.length === 0) return;
    const ids = filteredLeads.map((l) => l.id);
    const allSelected = ids.every((id) => selectedLeadIds.includes(id));
    setSelectedLeadIds(allSelected ? [] : ids);
  };

  const handleAssignSelected = async () => {
    if (!selectedAgentId || selectedLeadIds.length === 0) return;
    setAssigning(true);
    try {
      const res = await bulkAssignAgent(selectedLeadIds, selectedAgentId);
      if (res.success) {
        toast.success("Selected leads assigned");
        setSelectedLeadIds([]);
        setSelectedAgentId("");
        await loadData();
      } else {
        toast.error(res?.error?.message || "Failed to assign selected leads");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to assign selected leads";
      toast.error(backendMessage);
    } finally {
      setAssigning(false);
    }
  };

  const handleUnassignSelected = async () => {
    if (summarySelectedLeadIds.length === 0) return;
    setUnassigning(true);
    try {
      const res = await bulkUnassignAgent(summarySelectedLeadIds);
      if (res.success) {
        toast.success("Selected leads unassigned");
        setSummarySelectedLeadIds([]);
        await loadData();
      } else {
        toast.error(res?.error?.message || "Failed to unassign leads");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to unassign leads";
      toast.error(backendMessage);
    } finally {
      setUnassigning(false);
    }
  };

  const handleAssignByCount = async () => {
    const count = Number(bulkCount) || 0;
    if (!selectedAgentId || count <= 0) return;
    // assign from current unassigned leads only
    const pool = leads.filter((l) => !l.assigned_agent_id);
    if (pool.length === 0) {
      toast.error("No unassigned leads available");
      return;
    }
    const ids = pool.slice(0, count).map((l) => l.id);
    if (ids.length === 0) {
      toast.error("Nothing to assign");
      return;
    }
    setAssigning(true);
    try {
      const res = await bulkAssignAgent(ids, selectedAgentId);
      if (res.success) {
        toast.success("Leads assigned by count");
        setSelectedLeadIds((prev) => prev.filter((id) => !ids.includes(id)));
        setBulkCount(0);
        await loadData();
      } else {
        toast.error(res?.error?.message || "Failed to assign leads");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to assign leads";
      toast.error(backendMessage);
    } finally {
      setAssigning(false);
    }
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <SidebarTrigger className="mr-4" />
              <h1 className="text-2xl font-bold">Assign Leads</h1>
            </div>
          </header>
          <div className="p-6 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Lead Assignment
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      className="pl-9"
                      placeholder="Search leads by name, phone or email"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={
                          filteredLeads.length > 0 &&
                          filteredLeads.every((l) => selectedLeadIds.includes(l.id))
                        }
                        onChange={toggleAllVisible}
                      />
                      <span className="text-muted-foreground">
                        {selectedLeadIds.length > 0
                          ? `${selectedLeadIds.length} leads selected`
                          : "Select leads for assignment"}
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={selectedAgentId}
                          onValueChange={setSelectedAgentId}
                          disabled={assigning || agents.length === 0}
                        >
                          <SelectTrigger className="h-8 text-xs w-56">
                            <SelectValue
                              placeholder={
                                agents.length === 0
                                  ? "No agents available"
                                  : "Select agent for assignment"
                              }
                            />
                          </SelectTrigger>
                          {agents.length > 0 && (
                            <SelectContent>
                              {agents.map((agent) => (
                                <SelectItem key={agent.id} value={agent.id}>
                                  {agent.name} ({agent.email})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          )}
                        </Select>
                        <Input
                          type="number"
                          min={0}
                          className="h-8 w-16 text-xs"
                          value={bulkCount}
                          onChange={(e) => setBulkCount(e.target.value)}
                          placeholder="#"
                          disabled={agents.length === 0}
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={
                            assigning ||
                            agents.length === 0 ||
                            !selectedAgentId ||
                            !bulkCount ||
                            Number(bulkCount) <= 0
                          }
                          onClick={handleAssignByCount}
                        >
                          Assign by count
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={assigning || selectedLeadIds.length === 0 || !selectedAgentId}
                          onClick={handleAssignSelected}
                        >
                          Assign selected
                        </Button>
                      </div>
                      {agents.length === 0 && (
                        <p className="text-[10px] text-muted-foreground">
                          No agents found. Create agent users first to start assignment.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {loading ? (
                  <LoaderCentered message="Loading leads for assignment..." />
                ) : filteredLeads.length === 0 ? (
                  <div className="py-10 text-center text-muted-foreground flex flex-col items-center gap-2">
                    <Users className="w-8 h-8" />
                    <p className="text-sm font-medium text-foreground">No leads found</p>
                    <p className="text-xs">
                      Adjust your search filters or create/import leads first.
                    </p>
                  </div>
                ) : (
                  <div className="border rounded-md max-h-[480px] overflow-y-auto text-sm">
                    {filteredLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="flex items-start gap-2 px-3 py-2 border-b last:border-b-0 hover:bg-muted/40"
                      >
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4"
                          checked={selectedLeadIds.includes(lead.id)}
                          onChange={() => toggleLead(lead.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">
                                {lead.name || "Unnamed lead"}
                              </p>
                              <p className="text-xs text-muted-foreground truncate">
                                {lead.phone || lead.email || "No contact"}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[11px] text-muted-foreground mb-1">
                                {lead.status || "NEW"}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {(() => {
                                  const assigned = agents.find(
                                    (a) => a.id === lead.assigned_agent_id,
                                  );
                                  return assigned
                                    ? `Assigned: ${assigned.name}`
                                    : "Unassigned";
                                })()}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Agent Assignments
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <Select
                    value={summaryAgentId}
                    onValueChange={(value) => {
                      setSummaryAgentId(value);
                      setSummarySelectedLeadIds([]);
                    }}
                    disabled={agents.length === 0}
                  >
                    <SelectTrigger className="h-8 text-xs w-64">
                      <SelectValue
                        placeholder={
                          agents.length === 0
                            ? "No agents available"
                            : "Select agent to view assignments"
                        }
                      />
                    </SelectTrigger>
                    {agents.length > 0 && (
                      <SelectContent>
                        {agents.map((agent) => (
                          <SelectItem key={agent.id} value={agent.id}>
                            {agent.name} ({agent.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    )}
                  </Select>
                  {summaryAgentId && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={
                        unassigning || summarySelectedLeadIds.length === 0
                      }
                      onClick={handleUnassignSelected}
                    >
                      Unassign selected
                    </Button>
                  )}
                </div>
                {summaryAgentId ? (
                  (() => {
                    const assignedLeads = leads.filter(
                      (l) => l.assigned_agent_id === summaryAgentId,
                    );
                    if (assignedLeads.length === 0) {
                      return (
                        <p className="text-xs text-muted-foreground py-4">
                          No leads currently assigned to this agent.
                        </p>
                      );
                    }

                    const baseStatuses = [
                      "NEW",
                      "CONTACTED",
                      "FOLLOW_UP",
                      "SITE_VISIT",
                      "NEGOTIATION",
                      "BOOKED",
                      "LOST",
                    ];
                    const summary = assignedLeads.reduce(
                      (acc, lead) => {
                        const status = (lead.status || "NEW").toUpperCase();
                        acc.total += 1;
                        if (!acc.byStatus[status]) acc.byStatus[status] = 0;
                        acc.byStatus[status] += 1;
                        return acc;
                      },
                      { total: 0, byStatus: {} },
                    );

                    return (
                      <div className="space-y-2">
                        <div className="text-[11px] text-muted-foreground flex flex-wrap gap-3">
                          <span className="font-medium text-foreground">
                            Total: {summary.total}
                          </span>
                          {baseStatuses.map((st) => {
                            const count = summary.byStatus[st] || 0;
                            if (!count) return null;
                            return (
                              <span key={st}>
                                {st.replace("_", " ")}: {count}
                              </span>
                            );
                          })}
                        </div>
                        <div className="border rounded-md max-h-64 overflow-y-auto text-sm">
                          {assignedLeads.map((lead) => (
                            <div
                              key={lead.id}
                              className="flex items-start gap-2 px-3 py-2 border-b last:border-b-0"
                            >
                              <input
                                type="checkbox"
                                className="mt-1 h-4 w-4"
                                checked={summarySelectedLeadIds.includes(lead.id)}
                                onChange={() => toggleSummaryLead(lead.id)}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {lead.name || "Unnamed lead"}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {lead.phone || lead.email || "No contact"}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <p className="text-xs text-muted-foreground py-4">
                    Select an agent to see which leads are assigned and optionally
                    unassign some of them.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default AssignLeads;
