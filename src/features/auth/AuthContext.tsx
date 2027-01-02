import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  updateUser: (
    patch: Partial<Pick<User, "fullName" | "title" | "avatarUrl">>
  ) => Promise<void>;
  logout: () => void;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = React.useState<User | null>(
    () => restoreSession()?.user ?? null
  );
  const [isLoading, setIsLoading] = React.useState(false);

  const login = React.useCallback(
    async (payload: LoginPayload) => {
      setIsLoading(true);
      try {
        queryClient.clear();
        const session = await authService.login(payload);
        setUser(session.user);
      } finally {
        setIsLoading(false);
      }
    },
    [queryClient]
  );

  const register = React.useCallback(
    async (payload: RegisterPayload) => {
      setIsLoading(true);
      try {
        queryClient.clear();
        const session = await authService.register(payload);
        setUser(session.user);
      } finally {
        setIsLoading(false);
      }
    },
    [queryClient]
  );

  const logout = React.useCallback(() => {
    authService.logout();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  const updateUser = React.useCallback(
    async (patch: Partial<Pick<User, "fullName" | "title" | "avatarUrl">>) => {
      const updated = await authService.updateProfile(patch);
      setUser(updated);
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
