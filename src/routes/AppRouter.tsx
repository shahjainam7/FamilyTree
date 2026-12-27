import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/layouts/AppLayout";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { MyFamiliesPage } from "@/features/families/MyFamiliesPage";
import { FamilyWorkspacePage } from "@/features/families/FamilyWorkspacePage";
import { PersonProfilePage } from "@/features/persons/PersonProfilePage";
import { FamilyTreePage } from "@/features/family-tree/FamilyTreePage";
import { TimelinePage } from "@/features/timeline/TimelinePage";
import { InvitationsPage } from "@/features/invitations/InvitationsPage";
import { AcceptInvitationPage } from "@/features/invitations/AcceptInvitationPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";

export function AppRouter() {
  return (
    <Routes>
      {/* Public authentication & invitation acceptance routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/invitations/accept" element={<AcceptInvitationPage />} />

      {/* Authenticated application shell */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="/families" element={<MyFamiliesPage />} />
        <Route path="/families/:familyId" element={<FamilyWorkspacePage />} />
        <Route
          path="/families/:familyId/persons/:personId"
          element={<PersonProfilePage />}
        />
        <Route path="/families/:familyId/tree" element={<FamilyTreePage />} />
        <Route path="/tree" element={<FamilyTreePage />} />
        <Route path="/families/:familyId/timeline" element={<TimelinePage />} />
        <Route path="/timeline" element={<TimelinePage />} />
        <Route path="/invitations" element={<InvitationsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
