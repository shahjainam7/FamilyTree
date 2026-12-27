export function formatRelativeDate(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatBirthdayLabel(birthDateIso: string): {
  monthDay: string;
  daysUntil: number;
  turningAge: number;
} {
  const birth = new Date(birthDateIso + "T00:00:00");
  const today = new Date();
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  let nextBirthday = new Date(
    todayStart.getFullYear(),
    birth.getMonth(),
    birth.getDate()
  );

  if (nextBirthday < todayStart) {
    nextBirthday = new Date(
      todayStart.getFullYear() + 1,
      birth.getMonth(),
      birth.getDate()
    );
  }

  const diffMs = nextBirthday.getTime() - todayStart.getTime();
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const turningAge = nextBirthday.getFullYear() - birth.getFullYear();

  const monthDay = nextBirthday.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  return { monthDay, daysUntil, turningAge };
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatLifespan(
  birthDate?: string,
  deathDate?: string,
  isDeceased?: boolean
): string {
  const birthYear = birthDate ? new Date(birthDate + "T00:00:00").getFullYear() : null;
  const deathYear = deathDate ? new Date(deathDate + "T00:00:00").getFullYear() : null;
  const deceased = Boolean(isDeceased || deathDate);

  if (birthYear && deathYear) return `${birthYear} – ${deathYear}`;
  if (birthYear && deceased) return `${birthYear} – Deceased`;
  if (birthYear) return `Born ${birthYear}`;
  if (deathYear) return `Passed ${deathYear}`;
  if (deceased) return "Deceased";
  return "Dates unknown";
}

export function formatCalendarDate(isoDate?: string): string {
  if (!isoDate) return "Not recorded";
  const parsed = new Date(isoDate + (isoDate.includes("T") ? "" : "T00:00:00"));
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function calculateAge(birthDate?: string, deathDate?: string): number | null {
  if (!birthDate) return null;
  const birth = new Date(birthDate + "T00:00:00");
  if (Number.isNaN(birth.getTime())) return null;
  const end = deathDate ? new Date(deathDate + "T00:00:00") : new Date();
  let age = end.getFullYear() - birth.getFullYear();
  const monthDiff = end.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && end.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

/**
 * Sorts people within a generation from oldest to youngest:
 * 1. Explicit numeric birthOrder (1, 2, 3...) when provided
 * 2. Birth date (earliest / oldest first)
 * 3. Alphabetical by full name as a stable tie-breaker
 */
export function comparePersonsByAge(
  a: { birthDate?: string; birthOrder?: number; fullName: string },
  b: { birthDate?: string; birthOrder?: number; fullName: string }
): number {
  const aOrder = typeof a.birthOrder === "number" ? a.birthOrder : null;
  const bOrder = typeof b.birthOrder === "number" ? b.birthOrder : null;

  if (aOrder !== null && bOrder !== null && aOrder !== bOrder) {
    return aOrder - bOrder;
  }
  if (aOrder !== null && bOrder === null) {
    return -1;
  }
  if (aOrder === null && bOrder !== null) {
    return 1;
  }

  const aDate = a.birthDate?.trim() || "";
  const bDate = b.birthDate?.trim() || "";
  if (aDate && bDate) {
    if (aDate !== bDate) return aDate.localeCompare(bDate);
  } else if (aDate && !bDate) {
    return -1;
  } else if (!aDate && bDate) {
    return 1;
  }
  return a.fullName.localeCompare(b.fullName);
}
