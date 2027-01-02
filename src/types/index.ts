export type FamilyRole = "owner" | "admin" | "editor" | "viewer";

export type Gender = "male" | "female" | "other" | "unspecified";

export type RelationshipType =
  | "parent_child"
  | "spouse"
  | "adoptive_parent"
  | "step_parent"
  | "former_spouse";

export type EventType =
  | "birth"
  | "marriage"
  | "graduation"
  | "anniversary"
  | "achievement"
  | "reunion"
  | "memorial"
  | "custom";

export type InvitationStatus = "pending" | "accepted" | "declined" | "expired";

export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  title?: string;
}

export interface AuthSession {
  accessToken: string;
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface FamilyTree {
  id: string;
  name: string;
  description: string;
  originLocation?: string;
  thumbnailUrl?: string;
  accentTone: "forest" | "sage" | "gold" | "terracotta";
  memberCount: number;
  generationCount: number;
  role: FamilyRole;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFamilyPayload {
  name: string;
  description: string;
  originLocation?: string;
  accentTone?: FamilyTree["accentTone"];
}

export interface UpdateFamilyPayload {
  name?: string;
  description?: string;
  originLocation?: string;
  accentTone?: FamilyTree["accentTone"];
}

export interface PersonPhoto {
  id: string;
  url: string;
  caption: string;
  uploadedAt: string;
}

export interface Person {
  id: string;
  familyId: string;
  fullName: string;
  gender: Gender;
  birthDate?: string;
  deathDate?: string;
  birthTithi?: string;
  deathTithi?: string;
  isDeceased?: boolean;
  birthplace?: string;
  occupation?: string;
  biography?: string;
  photoUrl?: string;
  photos?: PersonPhoto[];
  generation: number;
  birthOrder?: number;
}

export interface CreatePersonPayload {
  fullName: string;
  gender: Gender;
  birthDate?: string;
  deathDate?: string;
  birthTithi?: string;
  deathTithi?: string;
  isDeceased?: boolean;
  birthplace?: string;
  occupation?: string;
  biography?: string;
  photoUrl?: string;
  generation: number;
  birthOrder?: number;
}

export type UpdatePersonPayload = Partial<CreatePersonPayload>;

export interface CreateRelationshipPayload {
  sourcePersonId: string;
  targetPersonId: string;
  type: RelationshipType;
}

export interface CreateEventPayload {
  title: string;
  type: EventType;
  date: string;
  description?: string;
  relatedPersonIds: string[];
}

export interface Relationship {
  id: string;
  familyId: string;
  sourcePersonId: string;
  targetPersonId: string;
  type: RelationshipType;
}

export interface FamilyEvent {
  id: string;
  familyId: string;
  title: string;
  type: EventType;
  date: string;
  description?: string;
  relatedPersonIds: string[];
}

export interface Invitation {
  id: string;
  familyId: string;
  familyName: string;
  email: string;
  role: Exclude<FamilyRole, "owner">;
  status: InvitationStatus;
  invitedBy: string;
  sentAt: string;
}

export interface FamilyMemberAccess {
  membershipId: string;
  userId: string;
  familyId: string;
  familyName: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  role: FamilyRole;
}

export interface ActivityItem {
  id: string;
  familyId: string;
  familyName: string;
  actorName: string;
  actorInitials: string;
  action: string;
  target: string;
  timestamp: string;
  category: "member" | "tree" | "event" | "invitation";
}

export interface UpcomingBirthday {
  personId: string;
  fullName: string;
  familyId: string;
  familyName: string;
  birthDate: string;
  photoUrl?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  href?: string;
}

export interface DashboardSummary {
  totalFamilies: number;
  totalMembers: number;
  totalGenerations: number;
  pendingInvitations: number;
  recentActivity: ActivityItem[];
  upcomingBirthdays: UpcomingBirthday[];
  families: FamilyTree[];
}
