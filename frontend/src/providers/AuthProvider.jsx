import { useEffect } from "react";
import useAuthStore from "@/store/authStore";
import { fetchCurrentUser } from "@/api/auth";
import { normalizeRole } from "@/lib/roleUtils";
import { Loader2 } from "lucide-react";

export function AuthProvider({ children }) {
  const { accessToken, setUser, setIsLoadingUser, logout, isLoadingUser } = useAuthStore();

  useEffect(() => {
    const initAuth = async () => {
      if (!accessToken) {
        setIsLoadingUser(false);
        return;
      }

      setIsLoadingUser(true);
      try {
        const response = await fetchCurrentUser();
        if (response.success && response.data) {
          const userData = response.data;
          setUser({
            id: userData.id,
            name: userData.name,
            email: userData.email,
            role: normalizeRole(userData.role),
            tenantId: userData.tenant_id,
          });
        } else {
          logout();
        }
      } catch (error) {
        console.error("Failed to fetch user:", error);
        logout();
      } finally {
        setIsLoadingUser(false);
      }
    };

    initAuth();
  }, [accessToken]);

  if (isLoadingUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return children;
}

export default AuthProvider;
