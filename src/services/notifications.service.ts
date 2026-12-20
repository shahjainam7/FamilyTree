import type { NotificationItem } from "@/types";
import { INITIAL_NOTIFICATIONS } from "./mock-data";

export function getInitialNotifications(): NotificationItem[] {
  return [...INITIAL_NOTIFICATIONS];
}
