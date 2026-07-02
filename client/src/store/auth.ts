import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/types";

interface AuthState {
  token: string | null;
  user: User | null;
  authDisabled: boolean;
  setAuth: (token: string, user: User) => void;
  setUser: (user: User) => void;
  setAuthDisabled: (v: boolean) => void;
  logout: () => void;
  isAdmin: () => boolean;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      authDisabled: false,
      setAuth: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      setAuthDisabled: (v) => set({ authDisabled: v }),
      logout: () => set({ token: null, user: null }),
      isAdmin: () => get().user?.role === "ADMIN",
    }),
    { name: "crm-auth", partialize: (s) => ({ token: s.token, user: s.user }) }
  )
);
