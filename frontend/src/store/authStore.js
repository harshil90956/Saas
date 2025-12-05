import { create } from "zustand";
import { persist } from "zustand/middleware";
import { normalizeRole } from "@/lib/roleUtils";

const useAuthStore = create(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      isLoadingUser: true,

      setToken: (token) => {
        set({ accessToken: token });
      },

      setUser: (userData) => {
        if (!userData) {
          set({ user: null });
          return;
        }
        const normalizedRole = normalizeRole(userData.role);
        set({
          user: {
            id: userData.id,
            name: userData.name,
            email: userData.email,
            role: normalizedRole,
            tenantId: userData.tenant_id || userData.tenantId,
          },
        });
      },

      setIsLoadingUser: (loading) => {
        set({ isLoadingUser: loading });
      },

      logout: () => {
        set({ accessToken: null, user: null, isLoadingUser: false });
        localStorage.removeItem("auth-storage");
      },

      getRole: () => {
        return get().user?.role || null;
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({ accessToken: state.accessToken }),
    }
  )
);

export default useAuthStore;
