import * as React from "react";
import {
  authService,
  restoreSession,
} from "@/services/auth.service";
import type { LoginPayload, RegisterPayload, User } from "@/types";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  updateUser: (patch: Partial<Pick<User, "fullName" | "title">>) => void;
  logout: () => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<User | null>(
    () => restoreSession()?.user ?? null
  );
  const [isLoading, setIsLoading] = React.useState(false);

  const login = React.useCallback(async (payload: LoginPayload) => {
    setIsLoading(true);
    try {
      const session = await authService.login(payload);
      setUser(session.user);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = React.useCallback(async (payload: RegisterPayload) => {
    setIsLoading(true);
    try {
      const session = await authService.register(payload);
      setUser(session.user);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = React.useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

  const updateUser = React.useCallback(
    (patch: Partial<Pick<User, "fullName" | "title">>) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next: User = { ...prev, ...patch };
        try {
          const storage = localStorage.getItem("familyroots_auth_user")
            ? localStorage
            : sessionStorage;
          storage.setItem("familyroots_auth_user", JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    []
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      updateUser,
      logout,
    }),
    [user, isLoading, login, register, updateUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return context;
}
