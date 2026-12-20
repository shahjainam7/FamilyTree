import { useQuery } from "@tanstack/react-query";
import { dashboardService } from "@/services/dashboard.service";
import { familyKeys } from "./useFamilies";

export function useDashboardSummary() {
  return useQuery({
    queryKey: familyKeys.dashboard,
    queryFn: () => dashboardService.getSummary(),
  });
}
