import * as React from "react";
import { useFamilies } from "@/hooks/useFamilies";
import { FamilyFormDialog } from "@/features/families/components/FamilyFormDialog";

interface AppShellContextValue {
  openCreateFamily: () => void;
  globalSearch: string;
  setGlobalSearch: (value: string) => void;
}

const AppShellContext = React.createContext<AppShellContextValue | null>(null);

/**
 * Shared UI state provider for shell-level actions (e.g., triggering the
 * "Create Family Tree" dialog from the Navbar, Dashboard, or My Families page).
 */
export function AppShellProvider({ children }: { children: React.ReactNode }) {
  const [createOpen, setCreateOpen] = React.useState(false);
  const [globalSearch, setGlobalSearch] = React.useState("");

  // Keep families warm in cache so quick search in the navbar feels instant
  useFamilies();

  const value = React.useMemo(
    () => ({
      openCreateFamily: () => setCreateOpen(true),
      globalSearch,
      setGlobalSearch,
    }),
    [globalSearch]
  );

  return (
    <AppShellContext.Provider value={value}>
      {children}
      <FamilyFormDialog open={createOpen} onOpenChange={setCreateOpen} />
    </AppShellContext.Provider>
  );
}

export function useAppShell() {
  const context = React.useContext(AppShellContext);
  if (!context) {
    throw new Error("useAppShell must be used inside <AppShellProvider>.");
  }
  return context;
}
