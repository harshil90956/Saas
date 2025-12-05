import { Navigate, useLocation } from "react-router-dom";
import useAuthStore from "@/store/authStore";
import { Loader2 } from "lucide-react";

export function AuthGuard({ children }) {
  const { accessToken, user, isLoadingUser } = useAuthStore();
  const location = useLocation();

  if (isLoadingUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Authenticating...</p>
        </div>
      </div>
    );
  }

  if (!accessToken || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export default AuthGuard;
