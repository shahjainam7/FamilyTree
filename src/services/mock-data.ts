import type {
  ActivityItem,
  FamilyEvent,
  FamilyTree,
  Invitation,
  NotificationItem,
  Person,
  Relationship,
  User,
} from "@/types";

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function birthDateInDays(daysFromNow: number, birthYear: number): string {
  const target = new Date();
  target.setDate(target.getDate() + daysFromNow);
  const month = String(target.getMonth() + 1).padStart(2, "0");
  const day = String(target.getDate()).padStart(2, "0");
  return `${birthYear}-${month}-${day}`;
}

export const CURRENT_USER: User = {
  id: "user-1",
  fullName: "Elena Whitaker",
  email: "elena.whitaker@example.com",
  title: "Family Archivist",
};

export const INITIAL_FAMILIES: FamilyTree[] = [
  {
    id: "fam-whitaker",
    name: "The Whitaker Heritage",
    description:
      "Four generations descended from Arthur and Clara Whitaker, originally settled in Vermont.",
    originLocation: "Burlington, Vermont",
    accentTone: "forest",
    memberCount: 14,
    generationCount: 4,
    role: "owner",
    createdAt: daysAgo(180),
    updatedAt: hoursAgo(3),
  },
  {
    id: "fam-mehta",
    name: "Mehta & Rao Lineage",
    description:
      "Maternal family archive tracing stories from Pune and Mysore across three generations.",
    originLocation: "Pune, Maharashtra",
    accentTone: "gold",
    memberCount: 9,
    generationCount: 3,
    role: "admin",
    createdAt: daysAgo(124),
    updatedAt: daysAgo(2),
  },
  {
    id: "fam-bennett",
    name: "Bennett Coastal Branch",
    description:
      "Maritime history, letters, and reunions from the coastal Bennett family in Maine.",
    originLocation: "Portland, Maine",
    accentTone: "sage",
    memberCount: 7,
    generationCount: 3,
    role: "editor",
    createdAt: daysAgo(62),
    updatedAt: daysAgo(6),
  },
];

export const INITIAL_PERSONS: Person[] = [
  // Whitaker — Generation 1 (Great-grandparents)
  {
    id: "p-w1",
    familyId: "fam-whitaker",
    fullName: "Arthur Whitaker",
    gender: "male",
    birthDate: "1924-04-12",
    deathDate: "2001-11-08",
    birthplace: "Montpelier, VT",
    occupation: "Cabinetmaker",
    biography:
      "Master cabinetmaker known across northern Vermont for hand-cut maple dining tables and cedar chests. Several pieces crafted in his workshop still live in family homes today.",
    generation: 1,
  },
  {
    id: "p-w2",
    familyId: "fam-whitaker",
    fullName: "Clara Whitaker",
    gender: "female",
    birthDate: "1926-09-03",
    deathDate: "2008-05-19",
    birthplace: "Rutland, VT",
    occupation: "Schoolteacher",
    biography:
      "Devoted elementary schoolteacher for thirty-two years who kept meticulous family journals, handwritten recipe cards, and annotated photographs dating back to 1945.",
    generation: 1,
  },
  // Whitaker — Generation 2 (Grandparents)
  {
    id: "p-w3",
    familyId: "fam-whitaker",
    fullName: "Thomas Whitaker",
    gender: "male",
    birthDate: birthDateInDays(4, 1951),
    birthplace: "Burlington, VT",
    occupation: "Civil Engineer",
    biography:
      "Designed pedestrian bridges and town waterworks throughout New England. Enjoys restoring wooden rowboats and hosting summer gatherings by Lake Champlain.",
    generation: 2,
  },
  {
    id: "p-w4",
    familyId: "fam-whitaker",
    fullName: "Margaret Whitaker",
    gender: "female",
    birthDate: "1953-07-22",
    birthplace: "Boston, MA",
    occupation: "Botanist",
    generation: 2,
  },
  {
    id: "p-w5",
    familyId: "fam-whitaker",
    fullName: "Evelyn Brooks",
    gender: "female",
    birthDate: "1955-02-14",
    birthplace: "Burlington, VT",
    occupation: "Librarian",
    generation: 2,
  },
  // Whitaker — Generation 3 (Parents)
  {
    id: "p-w6",
    familyId: "fam-whitaker",
    fullName: "Daniel Whitaker",
    gender: "male",
    birthDate: birthDateInDays(18, 1979),
    birthplace: "Burlington, VT",
    occupation: "Architect",
    generation: 3,
  },
  {
    id: "p-w7",
    familyId: "fam-whitaker",
    fullName: "Priya Whitaker",
    gender: "female",
    birthDate: "1981-08-30",
    birthplace: "Pune, India",
    occupation: "Pediatrician",
    generation: 3,
  },
  {
    id: "p-w8",
    familyId: "fam-whitaker",
    fullName: "Hannah Mercer",
    gender: "female",
    birthDate: "1983-05-11",
    birthplace: "Burlington, VT",
    occupation: "Journalist",
    generation: 3,
  },
  {
    id: "p-w9",
    familyId: "fam-whitaker",
    fullName: "Samuel Mercer",
    gender: "male",
    birthDate: "1982-10-02",
    birthplace: "Concord, NH",
    occupation: "Composer",
    generation: 3,
  },
  // Whitaker — Generation 4 (Children)
  {
    id: "p-w10",
    familyId: "fam-whitaker",
    fullName: "Elena Whitaker",
    gender: "female",
    birthDate: birthDateInDays(34, 2001),
    birthplace: "Boston, MA",
    occupation: "Archivist & Software Engineer",
    generation: 4,
  },
  {
    id: "p-w11",
    familyId: "fam-whitaker",
    fullName: "Lucas Whitaker",
    gender: "male",
    birthDate: "2004-06-15",
    birthplace: "Boston, MA",
    occupation: "Student",
    generation: 4,
  },
  {
    id: "p-w12",
    familyId: "fam-whitaker",
    fullName: "Maya Mercer",
    gender: "female",
    birthDate: birthDateInDays(9, 2009),
    birthplace: "Burlington, VT",
    generation: 4,
  },
  {
    id: "p-w13",
    familyId: "fam-whitaker",
    fullName: "Owen Mercer",
    gender: "male",
    birthDate: "2012-03-27",
    birthplace: "Burlington, VT",
    generation: 4,
  },
  {
    id: "p-w14",
    familyId: "fam-whitaker",
    fullName: "Nora Whitaker",
    gender: "female",
    birthDate: "1958-11-19",
    birthplace: "Burlington, VT",
    occupation: "Painter",
    generation: 2,
  },
  // Mehta & Rao Lineage
  {
    id: "p-m1",
    familyId: "fam-mehta",
    fullName: "Raghav Mehta",
    gender: "male",
    birthDate: "1948-03-04",
    birthplace: "Pune, India",
    occupation: "Professor of History",
    generation: 1,
  },
  {
    id: "p-m2",
    familyId: "fam-mehta",
    fullName: "Meera Mehta",
    gender: "female",
    birthDate: birthDateInDays(25, 1952),
    birthplace: "Mysore, India",
    occupation: "Classical Vocalist",
    generation: 1,
  },
  {
    id: "p-m3",
    familyId: "fam-mehta",
    fullName: "Vikram Mehta",
    gender: "male",
    birthDate: "1978-09-12",
    birthplace: "Pune, India",
    occupation: "Cardiologist",
    generation: 2,
  },
  {
    id: "p-m4",
    familyId: "fam-mehta",
    fullName: "Ananya Rao",
    gender: "female",
    birthDate: birthDateInDays(12, 1980),
    birthplace: "Bengaluru, India",
    occupation: "Urban Planner",
    generation: 2,
  },
  {
    id: "p-m5",
    familyId: "fam-mehta",
    fullName: "Aarav Mehta",
    gender: "male",
    birthDate: "2008-04-21",
    birthplace: "Bengaluru, India",
    generation: 3,
  },
  // Bennett Coastal Branch
  {
    id: "p-b1",
    familyId: "fam-bennett",
    fullName: "Henry Bennett",
    gender: "male",
    birthDate: "1942-05-06",
    deathDate: "2019-02-11",
    birthplace: "Portland, ME",
    occupation: "Harbor Master",
    generation: 1,
  },
  {
    id: "p-b2",
    familyId: "fam-bennett",
    fullName: "Ruth Bennett",
    gender: "female",
    birthDate: birthDateInDays(41, 1945),
    birthplace: "Bar Harbor, ME",
    occupation: "Historian",
    generation: 1,
  },
];

export const INITIAL_RELATIONSHIPS: Relationship[] = [
  // Generation 1 -> Generation 2
  { id: "r-1", familyId: "fam-whitaker", sourcePersonId: "p-w1", targetPersonId: "p-w2", type: "spouse" },
  { id: "r-2", familyId: "fam-whitaker", sourcePersonId: "p-w1", targetPersonId: "p-w3", type: "parent_child" },
  { id: "r-3", familyId: "fam-whitaker", sourcePersonId: "p-w2", targetPersonId: "p-w3", type: "parent_child" },
  { id: "r-4", familyId: "fam-whitaker", sourcePersonId: "p-w1", targetPersonId: "p-w5", type: "parent_child" },
  { id: "r-5", familyId: "fam-whitaker", sourcePersonId: "p-w2", targetPersonId: "p-w5", type: "parent_child" },
  { id: "r-14", familyId: "fam-whitaker", sourcePersonId: "p-w1", targetPersonId: "p-w14", type: "parent_child" },
  { id: "r-15", familyId: "fam-whitaker", sourcePersonId: "p-w2", targetPersonId: "p-w14", type: "parent_child" },
  // Generation 2 -> Generation 3
  { id: "r-6", familyId: "fam-whitaker", sourcePersonId: "p-w3", targetPersonId: "p-w4", type: "spouse" },
  { id: "r-7", familyId: "fam-whitaker", sourcePersonId: "p-w3", targetPersonId: "p-w6", type: "parent_child" },
  { id: "r-8", familyId: "fam-whitaker", sourcePersonId: "p-w4", targetPersonId: "p-w6", type: "parent_child" },
  { id: "r-16", familyId: "fam-whitaker", sourcePersonId: "p-w3", targetPersonId: "p-w8", type: "parent_child" },
  { id: "r-17", familyId: "fam-whitaker", sourcePersonId: "p-w4", targetPersonId: "p-w8", type: "parent_child" },
  // Generation 3 -> Generation 4
  { id: "r-9", familyId: "fam-whitaker", sourcePersonId: "p-w6", targetPersonId: "p-w7", type: "spouse" },
  { id: "r-10", familyId: "fam-whitaker", sourcePersonId: "p-w6", targetPersonId: "p-w10", type: "parent_child" },
  { id: "r-11", familyId: "fam-whitaker", sourcePersonId: "p-w7", targetPersonId: "p-w10", type: "parent_child" },
  { id: "r-12", familyId: "fam-whitaker", sourcePersonId: "p-w6", targetPersonId: "p-w11", type: "parent_child" },
  { id: "r-13", familyId: "fam-whitaker", sourcePersonId: "p-w7", targetPersonId: "p-w11", type: "parent_child" },
  { id: "r-18", familyId: "fam-whitaker", sourcePersonId: "p-w8", targetPersonId: "p-w9", type: "spouse" },
  { id: "r-19", familyId: "fam-whitaker", sourcePersonId: "p-w8", targetPersonId: "p-w12", type: "parent_child" },
  { id: "r-20", familyId: "fam-whitaker", sourcePersonId: "p-w9", targetPersonId: "p-w12", type: "parent_child" },
  { id: "r-21", familyId: "fam-whitaker", sourcePersonId: "p-w8", targetPersonId: "p-w13", type: "parent_child" },
  { id: "r-22", familyId: "fam-whitaker", sourcePersonId: "p-w9", targetPersonId: "p-w13", type: "parent_child" },
  // Mehta & Rao Lineage
  { id: "r-m1", familyId: "fam-mehta", sourcePersonId: "p-m1", targetPersonId: "p-m2", type: "spouse" },
  { id: "r-m2", familyId: "fam-mehta", sourcePersonId: "p-m1", targetPersonId: "p-m3", type: "parent_child" },
  { id: "r-m3", familyId: "fam-mehta", sourcePersonId: "p-m2", targetPersonId: "p-m3", type: "parent_child" },
  { id: "r-m4", familyId: "fam-mehta", sourcePersonId: "p-m3", targetPersonId: "p-m4", type: "spouse" },
  { id: "r-m5", familyId: "fam-mehta", sourcePersonId: "p-m3", targetPersonId: "p-m5", type: "parent_child" },
  { id: "r-m6", familyId: "fam-mehta", sourcePersonId: "p-m4", targetPersonId: "p-m5", type: "parent_child" },
  // Bennett Coastal Branch
  { id: "r-b1", familyId: "fam-bennett", sourcePersonId: "p-b1", targetPersonId: "p-b2", type: "spouse" },
];

export const INITIAL_EVENTS: FamilyEvent[] = [
  {
    id: "ev-1",
    familyId: "fam-whitaker",
    title: "Arthur & Clara's Wedding",
    type: "marriage",
    date: "1949-06-18",
    description: "Married at St. Paul's chapel in Burlington, Vermont.",
    relatedPersonIds: ["p-w1", "p-w2"],
  },
  {
    id: "ev-2",
    familyId: "fam-whitaker",
    title: "Annual Summer Reunion",
    type: "reunion",
    date: "2026-07-14",
    description: "Three branches gathered at Lake Champlain for the 15th reunion.",
    relatedPersonIds: ["p-w3", "p-w4", "p-w6", "p-w10"],
  },
];

export const INITIAL_INVITATIONS: Invitation[] = [
  {
    id: "inv-1",
    familyId: "fam-whitaker",
    familyName: "The Whitaker Heritage",
    email: "lucas.whitaker@example.com",
    role: "editor",
    status: "pending",
    invitedBy: "Elena Whitaker",
    sentAt: hoursAgo(14),
  },
  {
    id: "inv-2",
    familyId: "fam-whitaker",
    familyName: "The Whitaker Heritage",
    email: "hannah.mercer@example.com",
    role: "editor",
    status: "pending",
    invitedBy: "Elena Whitaker",
    sentAt: daysAgo(2),
  },
  {
    id: "inv-3",
    familyId: "fam-mehta",
    familyName: "Mehta & Rao Lineage",
    email: "vikram.mehta@example.com",
    role: "admin",
    status: "pending",
    invitedBy: "Elena Whitaker",
    sentAt: daysAgo(5),
  },
  {
    id: "inv-4",
    familyId: "fam-whitaker",
    familyName: "The Whitaker Heritage",
    email: "daniel.whitaker@example.com",
    role: "admin",
    status: "accepted",
    invitedBy: "Elena Whitaker",
    sentAt: daysAgo(30),
  },
];

export const INITIAL_ACTIVITY: ActivityItem[] = [
  {
    id: "act-1",
    familyId: "fam-whitaker",
    familyName: "The Whitaker Heritage",
    actorName: "Elena Whitaker",
    actorInitials: "EW",
    action: "updated the biography of",
    target: "Arthur Whitaker",
    timestamp: hoursAgo(3),
    category: "member",
  },
  {
    id: "act-2",
    familyId: "fam-whitaker",
    familyName: "The Whitaker Heritage",
    actorName: "Elena Whitaker",
    actorInitials: "EW",
    action: "sent an editor invitation to",
    target: "lucas.whitaker@example.com",
    timestamp: hoursAgo(14),
    category: "invitation",
  },
  {
    id: "act-3",
    familyId: "fam-mehta",
    familyName: "Mehta & Rao Lineage",
    actorName: "Priya Whitaker",
    actorInitials: "PW",
    action: "added a historical note for",
    target: "Raghav Mehta",
    timestamp: daysAgo(1),
    category: "event",
  },
  {
    id: "act-4",
    familyId: "fam-whitaker",
    familyName: "The Whitaker Heritage",
    actorName: "Daniel Whitaker",
    actorInitials: "DW",
    action: "recorded marriage event",
    target: "Arthur & Clara's Wedding",
    timestamp: daysAgo(3),
    category: "event",
  },
  {
    id: "act-5",
    familyId: "fam-bennett",
    familyName: "Bennett Coastal Branch",
    actorName: "Elena Whitaker",
    actorInitials: "EW",
    action: "joined workspace",
    target: "Bennett Coastal Branch",
    timestamp: daysAgo(6),
    category: "tree",
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Upcoming Birthday",
    description: "Thomas Whitaker turns 75 in 4 days.",
    timestamp: hoursAgo(2),
    read: false,
    href: "/families/fam-whitaker",
  },
  {
    id: "notif-2",
    title: "Invitation Pending",
    description: "Lucas Whitaker hasn't accepted the editor invite yet.",
    timestamp: hoursAgo(14),
    read: false,
    href: "/invitations",
  },
  {
    id: "notif-3",
    title: "Profile Updated",
    description: "Priya Whitaker added birthplace notes to Mehta & Rao Lineage.",
    timestamp: daysAgo(1),
    read: true,
    href: "/families/fam-mehta",
  },
];
