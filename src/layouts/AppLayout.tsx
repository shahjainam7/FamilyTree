import * as React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopNavbar } from "@/components/layout/TopNavbar";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { AppShellProvider } from "./AppShellContext";

const SIDEBAR_STORAGE_KEY = "familyroots_sidebar_collapsed";

export function AppLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
      return next;
    });
  };

  const isFullWidthRoute =
    location.pathname === "/tree" || /\/families\/[^/]+\/tree$/.test(location.pathname);

  return (
    <AppShellProvider>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopNavbar onOpenMobileMenu={() => setMobileOpen(true)} />

          <main
            className={
              isFullWidthRoute
                ? "w-full flex-1 px-3 py-3 sm:px-4 sm:py-4"
                : "mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
            }
          >
            <ErrorBoundary key={location.pathname}>
              <Outlet key={location.pathname} />
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </AppShellProvider>
  );
}
