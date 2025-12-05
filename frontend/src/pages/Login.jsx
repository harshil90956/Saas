import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { requestOtp, verifyOtp, fetchCurrentUser } from "@/api/auth";
import useAuthStore from "@/store/authStore";
import { normalizeRole, getRoleRedirectPath } from "@/lib/roleUtils";

const Login = () => {
  const navigate = useNavigate();
  const { setToken, setUser, accessToken, user } = useAuthStore();
  
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);

  // Redirect if already logged in
  if (accessToken && user) {
    const redirectPath = getRoleRedirectPath(user.role);
    navigate(redirectPath, { replace: true });
    return null;
  }

  const handleSendOTP = async (e) => {
    e.preventDefault();
    if (!email) {
      toast.error("Please enter your email address");
      return;
    }
    
    setLoading(true);
    try {
      const response = await requestOtp(email);
      if (response.success) {
        setOtpSent(true);
        toast.success("OTP sent to your email");
      } else {
        toast.error(response.message || "Failed to send OTP");
      }
    } catch (error) {
      const message = error.response?.data?.error?.message || error.response?.data?.message || "Failed to send OTP. Please try again.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    if (!otp) {
      toast.error("Please enter the OTP");
      return;
    }
    
    setLoading(true);
    try {
      const verifyResponse = await verifyOtp(email, otp);
      if (verifyResponse.success && verifyResponse.data?.access_token) {
        setToken(verifyResponse.data.access_token);
        
        // Fetch user data
        const userResponse = await fetchCurrentUser();
        if (userResponse.success && userResponse.data) {
          const userData = userResponse.data;
          setUser({
            id: userData.id,
            name: userData.name,
            email: userData.email,
            role: normalizeRole(userData.role),
            tenantId: userData.tenant_id,
          });
          
          toast.success("Login successful!");
          
          // Redirect based on role
          const redirectPath = getRoleRedirectPath(normalizeRole(userData.role));
          navigate(redirectPath, { replace: true });
        } else {
          toast.error("Failed to fetch user data");
        }
      } else {
        toast.error(verifyResponse.error?.message || verifyResponse.message || "Invalid OTP");
      }
    } catch (error) {
      const message = error.response?.data?.error?.message || error.response?.data?.message || "Failed to verify OTP. Please try again.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] gap-8 items-center">
        {/* Auth column */}
        <div className="max-w-md mx-auto w-full">
          <div className="mb-8">
            <div className="inline-flex items-center gap-2 mb-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-sm">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium tracking-tight text-slate-900">
                  Harshil Group CRM
                </span>
                <span className="text-xs text-slate-500">Multi-tenant real estate platform</span>
              </div>
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
              {otpSent ? "Verify your sign-in" : "Welcome back"}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {otpSent
                ? "Enter the one-time code we emailed to you to access your workspace."
                : "Sign in with your work email to access your tenant dashboard."}
            </p>
          </div>

          <Card className="rounded-xl shadow-sm border border-slate-200/80 bg-white/90 backdrop-blur">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">
                {otpSent ? "Verify OTP" : "Sign in with email"}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                {otpSent
                  ? "Enter the 6-digit code sent to your email address."
                  : "We'll send a secure one-time password to your email."}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {!otpSent ? (
                <form onSubmit={handleSendOTP} className="space-y-4 pt-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-sm font-medium text-slate-600">
                      Work email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={loading}
                      required
                      className="h-10 rounded-md"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-10 rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-sm text-sm font-medium"
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending code...
                      </>
                    ) : (
                      "Send one-time code"
                    )}
                  </Button>
                  <p className="text-[11px] text-slate-500">
                    By continuing, you agree to the terms for your tenant workspace.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVerifyOTP} className="space-y-4 pt-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="otp" className="text-sm font-medium text-slate-600">
                      One-time code
                    </Label>
                    <Input
                      id="otp"
                      type="text"
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      maxLength={6}
                      disabled={loading}
                      required
                      className="h-10 rounded-md tracking-[0.3em] text-center"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-9 rounded-md border-slate-200 text-sm"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp("");
                      }}
                      disabled={loading}
                    >
                      Back
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1 h-9 rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-sm text-sm font-medium"
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        "Verify & continue"
                      )}
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full h-8 rounded-md text-xs text-slate-600 hover:text-slate-900"
                    onClick={handleSendOTP}
                    disabled={loading}
                  >
                    Resend code
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Marketing / brand panel */}
        <div className="hidden lg:flex h-full items-center justify-center">
          <div className="w-full max-w-md rounded-2xl bg-white/80 backdrop-blur-md shadow-sm border border-slate-200/80 p-6 space-y-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Multi-tenant real estate CRM
            </p>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Close more deals with a focused sales workspace.
            </h2>
            <p className="text-sm text-slate-600">
              Track leads, bookings, units and activities across projects in a single, premium
              dashboard experience.
            </p>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 list-disc list-inside">
              <li>Pipeline views for admins, managers and agents</li>
              <li>Lead timeline with notes, tags and activities</li>
              <li>CSV imports, bulk actions and multi-tenant security</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
