import { useState, useEffect } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Clock, CheckCircle, XCircle, User, Building, Home, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import useAuthStore from "@/store/authStore";
import { fetchBookings, updateBookingStatus } from "@/api/bookings";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ROLES } from "@/lib/roleUtils";

const Bookings = () => {
  const { user } = useAuthStore();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const canUpdateStatus = user?.role === ROLES.ADMIN || user?.role === ROLES.MANAGER;

  useEffect(() => { loadBookings(); }, []);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const response = await fetchBookings();
      if (response.success) setBookings(response.data || []);
    } catch (error) {
      const backendMessage = error?.response?.data?.error?.message || "Failed to load bookings";
      toast.error(backendMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id, currentStatus, nextStatus) => {
    const actionLabel = nextStatus === "CONFIRMED" ? "confirm" : "cancel";
    const confirmed = window.confirm(
      `Are you sure you want to ${actionLabel} this booking?`
    );
    if (!confirmed) return;

    setUpdatingId(id);
    try {
      const response = await updateBookingStatus(id, nextStatus);
      if (response.success) {
        toast.success("Booking status updated");
        await loadBookings();
      } else {
        toast.error(response?.error?.message || "Failed to update booking status");
      }
    } catch (error) {
      const backendMessage =
        error?.response?.data?.error?.message || "Failed to update booking status";
      toast.error(backendMessage);
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusConfig = (status) => ({
    HOLD: { icon: Clock, label: "On Hold", className: "bg-warning/10 text-warning border-warning/20" },
    PENDING: { icon: Clock, label: "Pending", className: "bg-primary/10 text-primary border-primary/20" },
    CONFIRMED: { icon: CheckCircle, label: "Confirmed", className: "bg-success/10 text-success border-success/20" },
    CANCELLED: { icon: XCircle, label: "Cancelled", className: "bg-destructive/10 text-destructive border-destructive/20" },
  }[status] || { icon: Clock, label: status || "Unknown", className: "bg-muted text-muted-foreground" });

  const filteredBookings = bookings.filter(b => b.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar userRole={user?.role} />
        <main className="flex-1">
          <header className="h-16 border-b bg-card flex items-center justify-between px-6">
            <div className="flex items-center"><SidebarTrigger className="mr-4" /><h1 className="text-2xl font-bold">Bookings</h1></div>
            <Button variant="outline" onClick={loadBookings} disabled={loading}><RefreshCw className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
          </header>
          <div className="p-6 space-y-6">
            <div className="relative max-w-md"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" /><Input placeholder="Search bookings..." className="pl-10" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} /></div>
            {loading ? (
              <div className="space-y-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 w-full" />)}</div>
            ) : filteredBookings.length === 0 ? (
              <p className="text-center text-muted-foreground py-12">No bookings found</p>
            ) : (
              <div className="grid gap-4">
                {filteredBookings.map((booking) => {
                  const statusConfig = getStatusConfig(booking.status);
                  const StatusIcon = statusConfig.icon;
                  return (
                    <Card key={booking.id}>
                      <CardContent className="pt-6">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2"><User className="w-5 h-5 text-muted-foreground" /><h3 className="text-lg font-semibold">{booking.customer_name || "—"}</h3></div>
                            <p className="text-sm text-muted-foreground mt-1">{booking.unit_name || "—"} • {booking.project_name || "—"}</p>
                            <p className="text-lg font-bold mt-2">{booking.amount ? `₹${booking.amount.toLocaleString()}` : "—"}</p>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <Badge variant="outline" className={statusConfig.className}><StatusIcon className="w-3 h-3 mr-1" />{statusConfig.label}</Badge>
                            {canUpdateStatus && (
                              <div className="flex gap-2 mt-2">
                                {(booking.status === "PENDING" || booking.status === "HOLD") && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleUpdateStatus(booking.id, booking.status, "CONFIRMED")}
                                    disabled={updatingId === booking.id}
                                  >
                                    Confirm Booking
                                  </Button>
                                )}
                                {(booking.status === "PENDING" || booking.status === "CONFIRMED") && (
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => handleUpdateStatus(booking.id, booking.status, "CANCELLED")}
                                    disabled={updatingId === booking.id}
                                  >
                                    Cancel Booking
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
};

export default Bookings;
