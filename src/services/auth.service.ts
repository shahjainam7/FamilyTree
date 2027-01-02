import type {
  AuthSession,
  LoginPayload,
  RegisterPayload,
  User,
} from "@/types";
import { apiClient, USE_MOCK_API } from "./api-client";
import { CURRENT_USER } from "./mock-data";

export const TOKEN_STORAGE_KEY = "familyroots_access_token";
const USER_STORAGE_KEY = "familyroots_auth_user";
const MOCK_USERS_STORAGE_KEY = "familyroots_mock_users_v1";

interface MockUserRecord extends User {
  password: string;
}

const DEFAULT_DEMO_USER: MockUserRecord = {
  ...CURRENT_USER,
  password: "password123",
};

function delay(ms = 320): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadMockUsers(): MockUserRecord[] {
  try {
    const raw = localStorage.getItem(MOCK_USERS_STORAGE_KEY);
    if (!raw) return [DEFAULT_DEMO_USER];
    const parsed = JSON.parse(raw) as MockUserRecord[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [DEFAULT_DEMO_USER];
    }
    return parsed;
  } catch {
    return [DEFAULT_DEMO_USER];
  }
}

function saveMockUsers(users: MockUserRecord[]): void {
  localStorage.setItem(MOCK_USERS_STORAGE_KEY, JSON.stringify(users));
}

function toPublicUser(record: MockUserRecord): User {
  return {
    id: record.id,
    fullName: record.fullName,
    email: record.email,
    avatarUrl: record.avatarUrl,
    title: record.title,
  };
}

export function persistSession(session: AuthSession, rememberMe = true): void {
  const storage = rememberMe ? localStorage : sessionStorage;
  // Clear the opposite storage so there is only one active session source
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);

  storage.setItem(TOKEN_STORAGE_KEY, session.accessToken);
  storage.setItem(USER_STORAGE_KEY, JSON.stringify(session.user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
}

export function restoreSession(): AuthSession | null {
  try {
    const token =
      localStorage.getItem(TOKEN_STORAGE_KEY) ??
      sessionStorage.getItem(TOKEN_STORAGE_KEY);
    const rawUser =
      localStorage.getItem(USER_STORAGE_KEY) ??
      sessionStorage.getItem(USER_STORAGE_KEY);

    if (!token || !rawUser) return null;
    const user = JSON.parse(rawUser) as User;
    return { accessToken: token, user };
  } catch {
    return null;
  }
}

/**
 * Auth service layer.
 * Expected FastAPI endpoints:
 *   POST /auth/login
 *   POST /auth/register
 */
export const authService = {
  demoCredentials: {
    email: DEFAULT_DEMO_USER.email,
    password: DEFAULT_DEMO_USER.password,
  },

  async login(payload: LoginPayload): Promise<AuthSession> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<AuthSession>("/auth/login", {
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      });
      persistSession(data, payload.rememberMe ?? true);
      return data;
    }

    await delay(380);
    const users = loadMockUsers();
    const email = payload.email.trim().toLowerCase();
    const matched = users.find((u) => u.email.toLowerCase() === email);

    if (!matched || matched.password !== payload.password) {
      throw new Error("Invalid email or password. Try the demo credentials below.");
    }

    const session: AuthSession = {
      accessToken: `mock-token-${matched.id}-${Date.now()}`,
      user: toPublicUser(matched),
    };
    persistSession(session, payload.rememberMe ?? true);
    return session;
  },

  async register(payload: RegisterPayload): Promise<AuthSession> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<AuthSession>("/auth/register", {
        fullName: payload.fullName.trim(),
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
      });
      persistSession(data, true);
      return data;
    }

    await delay(420);
    const users = loadMockUsers();
    const email = payload.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error("An account with this email address already exists.");
    }

    const created: MockUserRecord = {
      id: `user-${Date.now()}`,
      fullName: payload.fullName.trim(),
      email,
      password: payload.password,
      title: "Family Archivist",
    };

    saveMockUsers([...users, created]);
    const session: AuthSession = {
      accessToken: `mock-token-${created.id}-${Date.now()}`,
      user: toPublicUser(created),
    };
    persistSession(session, true);
    return session;
  },

  async requestPasswordReset(email: string): Promise<void> {
    if (!USE_MOCK_API) {
      await apiClient.post("/auth/forgot-password", {
        email: email.trim().toLowerCase(),
      });
      return;
    }
    await delay(350);
  },

  async updateProfile(
    patch: Partial<Pick<User, "fullName" | "title" | "avatarUrl">>
  ): Promise<User> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.put<User>("/auth/me", {
        ...(patch.fullName !== undefined ? { fullName: patch.fullName.trim() } : {}),
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
      });
      const storage = localStorage.getItem(USER_STORAGE_KEY)
        ? localStorage
        : sessionStorage;
      storage.setItem(USER_STORAGE_KEY, JSON.stringify(data));
      return data;
    }

    await delay(220);
    const current = restoreSession()?.user;
    if (!current) {
      throw new Error("You must be signed in to update your profile.");
    }
    const updated: User = {
      ...current,
      ...(patch.fullName !== undefined ? { fullName: patch.fullName.trim() } : {}),
      ...(patch.title !== undefined ? { title: patch.title || undefined } : {}),
      ...(patch.avatarUrl !== undefined
        ? { avatarUrl: patch.avatarUrl || undefined }
        : {}),
    };
    const storage = localStorage.getItem(USER_STORAGE_KEY)
      ? localStorage
      : sessionStorage;
    storage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));

    const users = loadMockUsers();
    const idx = users.findIndex((u) => u.id === current.id);
    if (idx !== -1) {
      users[idx] = { ...users[idx], ...updated };
      saveMockUsers(users);
    }
    return updated;
  },

  logout(): void {
    clearSession();
  },
};
