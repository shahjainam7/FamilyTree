# FamilyRoots API Contract (FastAPI)

Base URL: `http://localhost:8000` (configured in frontend `.env` via `VITE_API_BASE_URL`).

All JSON keys use **camelCase** via Pydantic's `alias_generator=to_camel`, matching the TypeScript interfaces in `src/types/index.ts`.

## Authentication
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Create user account, returns `{ accessToken, user }` |
| `POST` | `/auth/login` | Public | Sign in with email + password, returns `{ accessToken, user }` |
| `POST` | `/auth/forgot-password` | Public | Queue password reset email |
| `GET` | `/auth/me` | Bearer | Get current authenticated user |

## Dashboard
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/dashboard/summary` | Bearer | Counts, recent activity, upcoming birthdays, and user's families |

## Families
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/families` | Bearer | List all families accessible to the user |
| `POST` | `/families` | Bearer | Create a family tree (caller becomes `owner`) |
| `GET` | `/families/{id}` | Bearer | Get a single family tree |
| `PUT` | `/families/{id}` | Owner/Admin | Update family tree details |
| `DELETE` | `/families/{id}` | Owner | Delete family tree and its records |
| `GET` | `/families/{id}/tree` | Bearer | Full graph payload (`family`, `persons`, `relationships`, `events`) |

## Persons, Photos & Relationships
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/families/{id}/persons` | Bearer | List members in a family tree |
| `POST` | `/families/{id}/persons` | Owner/Admin/Editor | Add member |
| `GET` | `/persons/{personId}` | Bearer | Get member profile + gallery photos |
| `PUT` | `/persons/{personId}` | Owner/Admin/Editor | Update member |
| `DELETE` | `/persons/{personId}` | Owner/Admin/Editor | Delete member and connected edges |
| `POST` | `/persons/{personId}/photos` | Owner/Admin/Editor | Multipart photo upload (`file`, `caption`) |
| `GET` | `/families/{id}/relationships` | Bearer | List relationship edges |
| `POST` | `/families/{id}/relationships` | Owner/Admin/Editor | Link two members |
| `DELETE` | `/relationships/{relId}` | Owner/Admin/Editor | Remove relationship edge |

## Events (Timeline)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/families/{id}/events` | Bearer | List events sorted newest-first |
| `POST` | `/families/{id}/events` | Owner/Admin/Editor | Create event |
| `PUT` | `/events/{eventId}` | Owner/Admin/Editor | Update event |
| `DELETE` | `/events/{eventId}` | Owner/Admin/Editor | Delete event |

## Invitations
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/invitations` | Bearer | List invitations across user's families |
| `POST` | `/families/{id}/invitations` | Owner/Admin | Send invitation (`email`, `role`) |
| `POST` | `/invitations/{id}/resend` | Owner/Admin | Resend invitation |
| `DELETE` | `/invitations/{id}` | Owner/Admin | Cancel invitation |

## Switching Database to PostgreSQL
Update `backend/.env`:
```env
DATABASE_URL=postgresql+psycopg2://postgres:yourpassword@localhost:5432/familyroots
```
Tables are created automatically on startup and seeded once with demo data (`elena.whitaker@example.com` / `password123`).
