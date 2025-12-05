import { useEffect, useMemo, useState } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, LineChart, Line, Tooltip, ResponsiveContainer } from "recharts";

import LoaderCentered from "@/components/LoaderCentered";
import useAuthStore from "@/store/authStore";
import { fetchLeads, fetchMyLeads } from "@/api/leads";
import { fetchAgents } from "@/api/users";
import { toast } from "sonner";
import { Users, Target, Globe, Calendar, BarChart3, PieChart as PieChartIcon, TrendingUp, Filter, Building, MapPin, Clock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const STATUS_ORDER = [
  "NEW",
  "CONTACTED",
  "FOLLOW_UP",
  "SITE_VISIT",
  "NEGOTIATION",
  "BOOKED",
  "LOST",
];

const STATUS_LABELS = {
  NEW: "New",
  CONTACTED: "Contacted",
  FOLLOW_UP: "Follow Up",
  SITE_VISIT: "Site Visit",
  NEGOTIATION: "Negotiation",
  BOOKED: "Booked",
  LOST: "Lost",
};

const STATUS_COLORS = {
  NEW: "#4f46e5", // indigo-600
  CONTACTED: "#0ea5e9", // sky-500
  FOLLOW_UP: "#f59e0b", // amber-500
  SITE_VISIT: "#8b5cf6", // violet-500
  NEGOTIATION: "#ec4899", // pink-500
  BOOKED: "#10b981", // emerald-500
  LOST: "#ef4444", // red-500
};

const LeadsAnalytics = () => {
  const { user } = useAuthStore();
  const [leads, setLeads] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [agentFilter, setAgentFilter] = useState("all");
  const [timeRange, setTimeRange] = useState("30d");

  const role = user?.role || "";
  const isAgent = role === "AGENT";

  useEffect(() => {
    // eslint-disable-next-line no-floating-promises
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      if (isAgent) {
        const res = await fetchMyLeads();
        if (res.success) setLeads(res.data || []);
      } else {
        const [leadsRes, agentsRes] = await Promise.all([
          fetchLeads(),
          fetchAgents(),
        ]);
        if (leadsRes.success) setLeads(leadsRes.data || []);
        if (agentsRes.success) {
          const rows = agentsRes.data?.rows || agentsRes.data || [];
          setAgents(rows);
        }
      }
    } catch (error) {
      toast.error("Failed to load analytics data");
    } finally {
      setLoading(false);
    }
  };

  const filteredLeads = useMemo(() => {
    if (isAgent) return leads;
    if (agentFilter === "all") return leads;

    const subset = leads.filter((l) => String(l.assigned_agent_id || "") === String(agentFilter));
    return subset.length > 0 ? subset : leads;
  }, [leads, isAgent, agentFilter]);

  // Vertical Bar Chart Data
  const statusData = useMemo(() => {
    const counts = {};
    STATUS_ORDER.forEach((st) => {
      counts[st] = 0;
    });
    filteredLeads.forEach((lead) => {
      const st = String(lead.status || "NEW").toUpperCase();
      if (!counts[st] && counts[st] !== 0) counts[st] = 0;
      counts[st] += 1;
    });
    return STATUS_ORDER.filter((st) => counts[st] > 0).map((st) => ({
      status: st,
      label: STATUS_LABELS[st] || st.replace("_", " "),
      value: counts[st],
      fill: STATUS_COLORS[st],
    }));
  }, [filteredLeads]);

  const agentData = useMemo(() => {
    if (isAgent) return [];
    const counts = {};
    filteredLeads.forEach((lead) => {
      const id = lead.assigned_agent_id || "UNASSIGNED";
      if (!counts[id]) {
        const agent = agents.find((a) => a.id === id);
        counts[id] = {
          id,
          name: agent ? agent.name.split(" ")[0] : id === "UNASSIGNED" ? "Unassigned" : "Unknown",
          count: 0,
        };
      }
      counts[id].count += 1;
    });
    return Object.values(counts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filteredLeads, agents, isAgent]);

  const totalLeads = filteredLeads.length;
  const closedStatuses = new Set(["BOOKED", "LOST"]);
  const closedCount = filteredLeads.filter((l) => closedStatuses.has(String(l.status || "").toUpperCase())).length;
  const openCount = totalLeads - closedCount;

  const sourceData = useMemo(() => {
    const counts = {};
    filteredLeads.forEach((lead) => {
      const src = (lead.source || "Unknown").trim() || "Unknown";
      if (!counts[src]) counts[src] = 0;
      counts[src] += 1;
    });
    return Object.entries(counts)
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [filteredLeads]);

  const cityData = useMemo(() => {
    const counts = {};
    filteredLeads.forEach((lead) => {
      const city = (lead.city || "Unknown").trim() || "Unknown";
      if (!counts[city]) counts[city] = 0;
      counts[city] += 1;
    });
    return Object.entries(counts)
      .map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filteredLeads]);

  const timeData = useMemo(() => {
    const counts = {};
    const days = timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 90;
    
    // Generate dates for the selected range
    const today = new Date();
    const dates = Array.from({ length: days }, (_, i) => {
      const date = new Date(today);
      date.setDate(date.getDate() - (days - 1 - i));
      return date.toISOString().slice(0, 10);
    });

    // Initialize all dates with 0
    dates.forEach(date => {
      counts[date] = 0;
    });

    // Count leads for each date
    filteredLeads.forEach((lead) => {
      if (!lead.created_at) return;
      const d = new Date(lead.created_at);
      if (Number.isNaN(d.getTime())) return;
      const key = d.toISOString().slice(0, 10);
      if (counts[key] !== undefined) {
        counts[key] += 1;
      }
    });

    return dates.map((date) => ({
      date: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: counts[date],
    }));
  }, [filteredLeads, timeRange]);

  const conversionRate = totalLeads > 0 ? ((closedCount / totalLeads) * 100).toFixed(1) : 0;

  if (loading) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full bg-gray-50">
          <AppSidebar userRole={user?.role} />
          <main className="flex-1">
            <LoaderCentered message="Loading analytics dashboard..." />
          </main>
        </div>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gray-50">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1 overflow-auto">
          {/* Header */}
          <header className="sticky top-0 z-10 h-16 border-b bg-white flex items-center px-6 shadow-sm">
            <SidebarTrigger className="mr-4 text-gray-600" />
            <div className="flex-1 flex items-center justify-between">
              <div>
                <h1 className="text-xl font-semibold text-gray-800">Lead Analytics</h1>
                <p className="text-sm text-gray-500">Comprehensive lead performance dashboard</p>
              </div>
              <div className="flex items-center gap-4">
                {!isAgent && agents.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Filter className="h-4 w-4 text-gray-500" />
                    <Select value={agentFilter} onValueChange={setAgentFilter}>
                      <SelectTrigger className="h-9 w-48 border-gray-200 bg-white">
                        <SelectValue placeholder="All Agents" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Agents</SelectItem>
                        {agents.map((agent) => (
                          <SelectItem key={agent.id} value={agent.id}>
                            {agent.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <Badge variant="outline" className="text-xs">
                  {totalLeads} leads
                </Badge>
              </div>
            </div>
          </header>

          <div className="p-6 space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="border-gray-200 bg-white">
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 bg-blue-50 rounded-lg flex items-center justify-center">
                      <Target className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Total Leads</p>
                      <p className="text-2xl font-bold text-gray-800 mt-1">{totalLeads}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-gray-200 bg-white">
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 bg-green-50 rounded-lg flex items-center justify-center">
                      <BarChart3 className="h-6 w-6 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Open Leads</p>
                      <p className="text-2xl font-bold text-gray-800 mt-1">{openCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-gray-200 bg-white">
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 bg-purple-50 rounded-lg flex items-center justify-center">
                      <TrendingUp className="h-6 w-6 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Conversion Rate</p>
                      <p className="text-2xl font-bold text-gray-800 mt-1">{conversionRate}%</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-gray-200 bg-white">
                <CardContent className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 bg-red-50 rounded-lg flex items-center justify-center">
                      <PieChartIcon className="h-6 w-6 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">Closed Leads</p>
                      <p className="text-2xl font-bold text-gray-800 mt-1">{closedCount}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* ROW 1: Sales Funnel + Lead Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Sales Funnel - Vertical Bar Chart */}
              <Card className="border-gray-200 bg-white">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-blue-600" />
                      <CardTitle>Sales Funnel</CardTitle>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {statusData.length} Stages
                    </Badge>
                  </div>
                  <CardDescription>Lead progression through sales pipeline</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={statusData}
                        layout="vertical"
                        margin={{ top: 10, left: 80, right: 20, bottom: 10 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
                        <XAxis 
                          type="number" 
                          tick={{ fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis 
                          type="category" 
                          dataKey="label"
                          tick={{ fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                          width={80}
                        />
                        <Tooltip formatter={(value) => [`${value} leads`, ""]} />
                        <Bar 
                          dataKey="value" 
                          radius={[0, 4, 4, 0]}
                          barSize={24}
                        >
                          {statusData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Lead Status Overview */}
              <Card className="border-gray-200 bg-white">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <PieChartIcon className="h-5 w-5 text-green-600" />
                      <CardTitle>Lead Status</CardTitle>
                    </div>
                    <div className="flex gap-2">
                      <div className="flex items-center gap-1 text-xs">
                        <div className="h-2 w-2 rounded-full bg-blue-500"></div>
                        <span>Open</span>
                      </div>
                      <div className="flex items-center gap-1 text-xs">
                        <div className="h-2 w-2 rounded-full bg-red-500"></div>
                        <span>Closed</span>
                      </div>
                    </div>
                  </div>
                  <CardDescription>Distribution of open vs closed leads</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'Open', value: openCount, color: '#3b82f6' },
                            { name: 'Closed', value: closedCount, color: '#ef4444' }
                          ]}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={2}
                          dataKey="value"
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          labelLine={false}
                        >
                          <Cell fill="#3b82f6" />
                          <Cell fill="#ef4444" />
                        </Pie>
                        <Tooltip formatter={(value) => [`${value} leads`, ""]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex justify-center gap-8 mt-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-600">{openCount}</div>
                        <div className="text-sm text-gray-500">Open</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-red-600">{closedCount}</div>
                        <div className="text-sm text-gray-500">Closed</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* ROW 2: Source Performance + City Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Lead Sources */}
              <Card className="border-gray-200 bg-white">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Globe className="h-5 w-5 text-purple-600" />
                      <CardTitle>Lead Sources</CardTitle>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      Top {sourceData.length}
                    </Badge>
                  </div>
                  <CardDescription>Performance by acquisition channel</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sourceData}
                        margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                        <XAxis 
                          dataKey="source" 
                          tick={{ fontSize: 12 }}
                          angle={-45}
                          textAnchor="end"
                          height={60}
                          interval={0}
                        />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(value) => [`${value} leads`, ""]} />
                        <Bar 
                          dataKey="count" 
                          fill="#8b5cf6" 
                          radius={[4, 4, 0, 0]}
                          barSize={40}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* City Distribution */}
              <Card className="border-gray-200 bg-white">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-5 w-5 text-cyan-600" />
                      <CardTitle>Geographic Distribution</CardTitle>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {cityData.length} Cities
                    </Badge>
                  </div>
                  <CardDescription>Leads by city location</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={cityData}
                        layout="vertical"
                        margin={{ top: 10, left: 100, right: 20, bottom: 10 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f3f4f6" />
                        <XAxis type="number" tick={{ fontSize: 12 }} />
                        <YAxis 
                          type="category" 
                          dataKey="city"
                          tick={{ fontSize: 12 }}
                          width={100}
                        />
                        <Tooltip formatter={(value) => [`${value} leads`, ""]} />
                        <Bar 
                          dataKey="count" 
                          fill="#06b6d4" 
                          radius={[0, 4, 4, 0]}
                          barSize={24}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* ROW 3: Time Trend + Agent Performance (if admin) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Leads Over Time */}
              <Card className="border-gray-200 bg-white">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="h-5 w-5 text-indigo-600" />
                      <CardTitle>Leads Over Time</CardTitle>
                    </div>
                    <Tabs value={timeRange} onValueChange={setTimeRange} className="w-auto">
                      <TabsList className="h-8">
                        <TabsTrigger value="7d" className="text-xs h-7">7D</TabsTrigger>
                        <TabsTrigger value="30d" className="text-xs h-7">30D</TabsTrigger>
                        <TabsTrigger value="90d" className="text-xs h-7">90D</TabsTrigger>
                      </TabsList>
                    </Tabs>
                  </div>
                  <CardDescription>Daily lead acquisition trend</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={timeData}
                        margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                        <XAxis 
                          dataKey="date" 
                          tick={{ fontSize: 12 }}
                          minTickGap={16}
                        />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip formatter={(value) => [`${value} leads`, ""]} />
                        <Line 
                          type="monotone" 
                          dataKey="count" 
                          stroke="#4f46e5" 
                          strokeWidth={2}
                          dot={{ r: 3 }}
                          activeDot={{ r: 5 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Agent Performance (Admin only) or Additional Metric */}
              {!isAgent ? (
                <Card className="border-gray-200 bg-white">
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Users className="h-5 w-5 text-orange-600" />
                        <CardTitle>Agent Performance</CardTitle>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        Top {agentData.length}
                      </Badge>
                    </div>
                    <CardDescription>Leads assigned per agent</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={agentData}
                          margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                          <XAxis 
                            dataKey="name" 
                            tick={{ fontSize: 12 }}
                          />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(value) => [`${value} leads`, ""]} />
                          <Bar 
                            dataKey="count" 
                            fill="#f59e0b" 
                            radius={[4, 4, 0, 0]}
                            barSize={40}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="border-gray-200 bg-white">
                  <CardHeader className="pb-4">
                    <div className="flex items-center gap-2">
                      <Building className="h-5 w-5 text-gray-600" />
                      <CardTitle>Your Performance</CardTitle>
                    </div>
                    <CardDescription>Your lead conversion metrics</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div>
                          <p className="text-sm text-gray-500">Your Conversion Rate</p>
                          <p className="text-2xl font-bold text-gray-800">{conversionRate}%</p>
                        </div>
                        <TrendingUp className="h-8 w-8 text-green-500" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 bg-blue-50 rounded-lg">
                          <p className="text-sm text-blue-600">Open Leads</p>
                          <p className="text-xl font-bold text-blue-800">{openCount}</p>
                        </div>
                        <div className="p-4 bg-green-50 rounded-lg">
                          <p className="text-sm text-green-600">Closed Leads</p>
                          <p className="text-xl font-bold text-green-800">{closedCount}</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Summary Footer */}
            <Card className="border-gray-200 bg-white">
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-sm text-gray-600">
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-2 rounded-full bg-green-500"></div>
                      <span>Data updated: {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div>
                      <span className="font-medium">Showing:</span> {filteredLeads.length} of {leads.length} leads
                    </div>
                  </div>
                  <div className="text-xs text-gray-500">
                    {agentFilter === "all" ? "All agents" : "Filtered by agent"}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default LeadsAnalytics;