import { Navigate } from "react-router-dom";
import useAuthStore from "@/store/authStore";
import { hasAccess } from "@/lib/roleUtils";

export function RoleGuard({ children, allowedRoles = [] }) {
  const { user } = useAuthStore();

  if (!user || !hasAccess(user.role, allowedRoles)) {
    return <Navigate to="/forbidden" replace />;
  }

  return children;
}

export default RoleGuard;
