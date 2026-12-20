import { Navigate, Route, Routes } from "react-router-dom";
import { Clock3, MailPlus, Network, Settings } from "lucide-react";
import { AppLayout } from "@/layouts/AppLayout";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { MyFamiliesPage } from "@/features/families/MyFamiliesPage";
import { FamilyWorkspacePage } from "@/features/families/FamilyWorkspacePage";
import { PersonProfilePage } from "@/features/persons/PersonProfilePage";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { PhasePlaceholderPage } from "@/components/common/PhasePlaceholderPage";

export function AppRouter() {
  return (
    <Routes>
      {/* Public authentication routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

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
        <Route
          path="/tree"
          element={
            <PhasePlaceholderPage
              title="Interactive Family Tree"
              phase="Phase 3"
              icon={<Network className="h-6 w-6" />}
              description="Visualize multiple generations dynamically with React Flow (@xyflow/react) and automatic ELK.js positioning."
              highlights={[
                "Custom member cards with photos and dates",
                "Parents above children, spouses side by side",
                "Zoom, pan, search, and fit-to-screen controls",
                "Click any node to open profile or add relatives",
              ]}
            />
          }
        />
        <Route
          path="/timeline"
          element={
            <PhasePlaceholderPage
              title="Family History Timeline"
              phase="Phase 4"
              icon={<Clock3 className="h-6 w-6" />}
              description="Chronicle births, marriages, graduations, achievements, reunions, and memorials in one chronological view."
              highlights={[
                "Add, edit, and delete family events",
                "Filter by event type and family member",
                "Chronological sorting across generations",
                "Rich timeline cards with linked profiles",
              ]}
            />
          }
        />
        <Route
          path="/invitations"
          element={
            <PhasePlaceholderPage
              title="Collaborator Invitations"
              phase="Phase 4"
              icon={<MailPlus className="h-6 w-6" />}
              description="Invite relatives to explore and contribute to your family trees with role-based permissions."
              highlights={[
                "Invite by email with role selection",
                "Owner, Admin, Editor, and Viewer roles",
                "Track pending and accepted invitations",
                "Resend or cancel invites anytime",
              ]}
            />
          }
        />
        <Route
          path="/settings"
          element={
            <PhasePlaceholderPage
              title="Workspace & Account Settings"
              phase="Phase 4"
              icon={<Settings className="h-6 w-6" />}
              description="Manage your personal profile, account security, family workspace defaults, privacy controls, and notifications."
              highlights={[
                "User profile and account details",
                "Family tree workspace settings",
                "Privacy and visibility controls",
                "Email and birthday reminder preferences",
              ]}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
