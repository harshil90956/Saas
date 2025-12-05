import { Button } from "@/components/ui/button";
import { ShieldX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import useAuthStore from "@/store/authStore";
import { getRoleRedirectPath, ROLES } from "@/lib/roleUtils";

const Forbidden = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const handleGoToDashboard = () => {
    const redirectPath = getRoleRedirectPath(user?.role);
    navigate(redirectPath);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-6 px-4">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-destructive/10 mb-4">
          <ShieldX className="w-10 h-10 text-destructive" />
        </div>
        <h1 className="text-4xl font-bold text-foreground">403</h1>
        <h2 className="text-2xl font-semibold text-foreground">Access Forbidden</h2>
        <p className="text-muted-foreground max-w-md">
          You do not have permission to access this page. Please contact your administrator if you believe this is an error.
        </p>
        <Button onClick={handleGoToDashboard} size="lg">
          Go to Dashboard
        </Button>
      </div>
    </div>
  );
};

export default Forbidden;
