import type { DashboardSummary, UpcomingBirthday } from "@/types";
import { apiClient, USE_MOCK_API } from "./api-client";
import { loadMockActivity, loadMockFamilies } from "./families.service";
import { loadMockPersons } from "./persons.service";
import { loadMockInvitations } from "./invitations.service";
import { formatBirthdayLabel } from "@/lib/formatters";

function delay(ms = 240): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const dashboardService = {
  async getSummary(): Promise<DashboardSummary> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<DashboardSummary>("/dashboard/summary");
      return data;
    }

    await delay(280);
    const families = loadMockFamilies().sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    const familyMap = new Map(families.map((f) => [f.id, f.name]));

    const totalMembers = families.reduce((sum, f) => sum + f.memberCount, 0);
    const totalGenerations = families.reduce(
      (max, f) => Math.max(max, f.generationCount),
      0
    );
    const pendingInvitations = loadMockInvitations().filter(
      (inv) => inv.status === "pending" && familyMap.has(inv.familyId)
    ).length;

    const upcomingBirthdays: UpcomingBirthday[] = loadMockPersons().filter(
      (person) =>
        Boolean(person.birthDate) &&
        !person.deathDate &&
        !person.isDeceased &&
        familyMap.has(person.familyId)
    )
      .map((person) => ({
        personId: person.id,
        fullName: person.fullName,
        familyId: person.familyId,
        familyName: familyMap.get(person.familyId) ?? "Family Tree",
        birthDate: person.birthDate as string,
        photoUrl: person.photoUrl,
      }))
      .sort(
        (a, b) =>
          formatBirthdayLabel(a.birthDate).daysUntil -
          formatBirthdayLabel(b.birthDate).daysUntil
      )
      .slice(0, 4);

    return {
      totalFamilies: families.length,
      totalMembers,
      totalGenerations,
      pendingInvitations,
      recentActivity: loadMockActivity().slice(0, 5),
      upcomingBirthdays,
      families,
    };
  },
};
