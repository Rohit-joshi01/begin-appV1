# API

Base path: `/api/v1`. The machine-readable contract is served at
**`GET /api/v1/openapi.json`** (OpenAPI 3.1), generated from the same Zod schemas that
validate requests, so it always matches the implementation.

## Authentication

Authentication endpoints are provided by Better Auth under `/api/auth` and use a session
cookie (`better-auth.session_token`). Their responses use Better Auth's own format, not the
envelope below.

| Method | Path                           | Purpose                                     |
| ------ | ------------------------------ | ------------------------------------------- |
| POST   | `/api/auth/sign-up/email`      | Register with name, email, password (≥ 8)   |
| POST   | `/api/auth/sign-in/email`      | Sign in with email and password             |
| POST   | `/api/auth/sign-in/social`     | Start OAuth (`provider`: `google`/`github`) |
| GET    | `/api/auth/callback/:provider` | OAuth callback                              |
| POST   | `/api/auth/sign-out`           | Revoke the current session                  |
| GET    | `/api/auth/get-session`        | Current session, or `null`                  |

Every `/api/v1` route except `/health`, `/openapi.json` and `/password-reset` requires a session
and returns `401 UNAUTHORIZED` without one. Browsers must send credentials (`credentials: 'include'`)
from an origin listed in `CORS_ORIGINS`.

When email is set up (`RESEND_API_KEY`), accounts whose address isn't confirmed get
`403 EMAIL_NOT_VERIFIED` from everything except `/users/me` and `/users/me/email-verification`.
A code has six digits, works for 10 minutes and allows 5 wrong tries. One can be sent per minute
and 5 per hour; asking sooner answers `sent: false` with the seconds left in `resendIn`.

## Response format

```json
{ "success": true, "data": {}, "meta": null }
```

Paginated lists put pagination in `meta`:

```json
{ "success": true, "data": [], "meta": { "page": 1, "pageSize": 20, "total": 42, "totalPages": 3 } }
```

Errors:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "name", "message": "Too small: expected string to have >=1 characters" }]
  }
}
```

| Code                    | Status | When                                                               |
| ----------------------- | ------ | ------------------------------------------------------------------ |
| `VALIDATION_ERROR`      | 400    | Invalid body, query, path parameter, or malformed JSON             |
| `VALIDATION_ERROR`      | 415    | The body isn't `application/json`                                  |
| `UNAUTHORIZED`          | 401    | No valid session                                                   |
| `FORBIDDEN`             | 403    | Lacks permission, or a change sent from another website            |
| `EMAIL_NOT_VERIFIED`    | 403    | The account's email address has to be confirmed first              |
| `EMAIL_NOT_SENT`        | 502    | The email provider didn't accept the email; try again              |
| `RESOURCE_NOT_FOUND`    | 404    | Missing, or not visible to the caller (no existence leak)          |
| `CONFLICT`              | 409    | Duplicate, or the change would break an invariant (last owner)     |
| `RATE_LIMITED`          | 429    | Too many sensitive requests from one IP, or requests from one user |
| `INTERNAL_SERVER_ERROR` | 500    | Anything unexpected (details are logged, never returned)           |

## Pagination, filtering, sorting

List endpoints accept `page` (≥ 1, default 1) and `pageSize` (1–100, default 20).

| Endpoint | Filters | Sort (`sort`, `order=asc|desc`) |
| -------------------------------------- | ------------------------------------------- | ------------------------------------------------- |
| `GET /workspaces/{id}/projects` | `status`, `categoryId`, `q` (name/description) | `name`, `createdAt` (default), `updatedAt` |
| `GET /projects/{id}/tasks` | `status`, `priority`, `assigneeId`, `q` (title) | `createdAt` (default), `updatedAt`, `dueDate`, `priority` |
| `GET /people` | `q`, `skills`, `interests` (comma-separated, all must match) | name; best match first with `q` |
| `GET /ventures` | `q` (name/description) | newest first; best match first with `q` |
| `GET /notifications` | `unreadOnly=true` | newest first |

Search (`q`) on `/people` and `/ventures` forgives typos, accents, unfinished words, other forms of a
word and word order. The API reads what the caller may see (at most 2000 rows, those that contain
`q` as typed first) and compares it with `searchByText` (`packages/validators/src/text-search.ts`),
which has no word list: it counts the letters that differ. The web app uses the same function for
your own ventures and asks. Everywhere else `q` is a literal, case-insensitive substring match (`%`
and `_` are not wildcards).

## Endpoints

Paths below are relative to `/api/v1`. The table is generated from the OpenAPI document.

### System

| Method | Path      | Description                              |
| ------ | --------- | ---------------------------------------- |
| GET    | `/health` | Liveness and database connectivity check |

### Users

| Method | Path              | Description                         |
| ------ | ----------------- | ----------------------------------- |
| GET    | `/users/me`       | Get the authenticated user          |
| PATCH  | `/users/me`       | Update the authenticated user       |
| GET    | `/users/{userId}` | Get public information about a user |

### Email verification

| Method | Path                                   | Description                                                     |
| ------ | -------------------------------------- | --------------------------------------------------------------- |
| POST   | `/users/me/email-verification`         | Email a code to the caller's own address (at most one a minute) |
| POST   | `/users/me/email-verification/confirm` | Confirm the caller's address with the code from the email       |

### Password reset

For people who can't log in, so without a session; limited per IP address like logging in. Needs
email to be set up (`409 CONFLICT` otherwise).

| Method | Path                      | Description                                                              |
| ------ | ------------------------- | ------------------------------------------------------------------------ |
| POST   | `/password-reset`         | `{ email }`: email a code to it, if it has an account                    |
| POST   | `/password-reset/confirm` | `{ email, code, password }`: set the new password and log out everywhere |

The code has eight digits and the same limits as the one above. Addresses without an account get
the same answers, only no email. Someone who joined with Google or GitHub gets a password as well.

### Profiles

| Method | Path                                  | Description                          |
| ------ | ------------------------------------- | ------------------------------------ |
| GET    | `/profiles/me`                        | Get the caller's profile             |
| POST   | `/profiles/me`                        | Create the caller's profile          |
| PATCH  | `/profiles/me`                        | Update the caller's profile          |
| POST   | `/profiles/me/social-links`           | Add a social link (one per platform) |
| DELETE | `/profiles/me/social-links/{linkId}`  | Remove a social link                 |
| POST   | `/profiles/me/skills`                 | Add a skill                          |
| DELETE | `/profiles/me/skills/{skillId}`       | Remove a skill                       |
| POST   | `/profiles/me/interests`              | Add an interest                      |
| DELETE | `/profiles/me/interests/{interestId}` | Remove an interest                   |
| GET    | `/profiles/{username}`                | Get a public profile by username     |

### People

| Method | Path               | Description                       |
| ------ | ------------------ | --------------------------------- |
| GET    | `/people`          | Browse and search public profiles |
| GET    | `/people/{userId}` | Get a person's public profile     |

### Search

| Method | Path            | Description                                   |
| ------ | --------------- | --------------------------------------------- |
| GET    | `/search/terms` | Terms to suggest while someone types a search |

Names, skills, interests and fields of study of the people the caller can find, and names and topics
of public ventures, most common first (at most 2000 of each). The web app loads them once, when a
search field gets the focus, and completes words in the browser
(`apps/web/src/features/search/suggest.ts`).

### Discovery, places, connections and safety

| Method | Path                                  | Description                                                  |
| ------ | ------------------------------------- | ------------------------------------------------------------ |
| GET    | `/users/me/location`                  | The caller's location (exact coordinates for the owner only) |
| PATCH  | `/users/me/location`                  | Set GPS coordinates and/or a manual area                     |
| DELETE | `/users/me/location`                  | Remove the location                                          |
| GET    | `/users/me/discovery`                 | Discovery preferences                                        |
| PATCH  | `/users/me/discovery`                 | Discoverable, intro requests, location visibility, radius    |
| GET    | `/discover`                           | Ranked, cursor-paginated discovery feed (`scope=…`)          |
| GET    | `/discover/nearby`                    | Nearby people within `radiusKm`                              |
| GET    | `/discover/campus`                    | People on the caller's campus                                |
| GET    | `/discover/recommendations`           | Best available scope for the caller                          |
| GET    | `/places`                             | Search regions, cities, localities                           |
| POST   | `/places`                             | Add a place (idempotent)                                     |
| GET    | `/campuses`                           | Search campuses                                              |
| POST   | `/campuses`                           | Add a campus (idempotent)                                    |
| GET    | `/connections`                        | Pending or accepted connections                              |
| POST   | `/connections`                        | Request a connection with a note                             |
| POST   | `/connections/{connectionId}/accept`  | Accept a request                                             |
| POST   | `/connections/{connectionId}/decline` | Decline a request                                            |
| DELETE | `/connections/{connectionId}`         | Withdraw a request or remove a connection                    |
| GET    | `/blocks`                             | People the caller blocked                                    |
| POST   | `/blocks`                             | Block someone                                                |
| DELETE | `/blocks/{userId}`                    | Unblock                                                      |
| POST   | `/reports`                            | Report someone                                               |

Search algorithm, ranking and privacy rules: [discovery.md](discovery.md).

### Workspaces

| Method | Path                        | Description                                          |
| ------ | --------------------------- | ---------------------------------------------------- |
| POST   | `/workspaces`               | Create a workspace (the caller becomes its owner)    |
| GET    | `/workspaces`               | List workspaces the caller belongs to                |
| GET    | `/workspaces/{workspaceId}` | Get a workspace                                      |
| PATCH  | `/workspaces/{workspaceId}` | Update a workspace (owner or admin)                  |
| DELETE | `/workspaces/{workspaceId}` | Delete a workspace and everything in it (owner only) |

### Memberships

| Method | Path                                                   | Description                                            |
| ------ | ------------------------------------------------------ | ------------------------------------------------------ |
| GET    | `/workspaces/{workspaceId}/members`                    | List workspace members                                 |
| POST   | `/workspaces/{workspaceId}/members`                    | Add an existing user to the workspace (owner or admin) |
| PATCH  | `/workspaces/{workspaceId}/members/{userId}`           | Change a member's role (owner only)                    |
| DELETE | `/workspaces/{workspaceId}/members/{userId}`           | Remove a member, or leave the workspace                |
| GET    | `/workspaces/{workspaceId}/invitations`                | List pending invitations (owner or admin)              |
| POST   | `/workspaces/{workspaceId}/invitations`                | Invite someone on Begin by email (owner or admin)      |
| DELETE | `/workspaces/{workspaceId}/invitations/{invitationId}` | Revoke a pending invitation (owner or admin)           |
| GET    | `/invitations`                                         | Invitations waiting for the caller's answer            |
| POST   | `/invitations/{invitationId}/accept`                   | Accept one and join the workspace                      |
| POST   | `/invitations/{invitationId}/decline`                  | Decline one                                            |

Inviting an email that no account uses is a `400`. Only the account with the invited email sees an
invitation and can answer it; for everyone else it is a `404`. Invitations expire after 7 days.

### Projects

| Method | Path                                                        | Description                                                             |
| ------ | ----------------------------------------------------------- | ----------------------------------------------------------------------- |
| POST   | `/workspaces/{workspaceId}/projects`                        | Create a project (the creator becomes its manager)                      |
| GET    | `/workspaces/{workspaceId}/projects`                        | List projects visible to the caller, with filtering, search and sorting |
| GET    | `/projects/{projectId}`                                     | Get a project                                                           |
| PATCH  | `/projects/{projectId}`                                     | Update a project (project manager or workspace owner/admin)             |
| DELETE | `/projects/{projectId}`                                     | Delete a project and its tasks and milestones                           |
| GET    | `/projects/{projectId}/members`                             | List project members                                                    |
| POST   | `/projects/{projectId}/members`                             | Add a workspace member to the project                                   |
| PATCH  | `/projects/{projectId}/members/{userId}`                    | Change a project member's role                                          |
| DELETE | `/projects/{projectId}/members/{userId}`                    | Remove a project member                                                 |
| GET    | `/workspaces/{workspaceId}/project-categories`              | List project categories in a workspace                                  |
| POST   | `/workspaces/{workspaceId}/project-categories`              | Create a project category (owner or admin)                              |
| DELETE | `/workspaces/{workspaceId}/project-categories/{categoryId}` | Delete a project category; its projects become uncategorised            |

### Ventures

| Method | Path                    | Description                              |
| ------ | ----------------------- | ---------------------------------------- |
| GET    | `/ventures`             | Browse and search public ventures        |
| GET    | `/ventures/feed`        | Timeline of public ventures and calls    |
| GET    | `/ventures/{projectId}` | Get a public venture with its open calls |

A venture is public when its project's `visibility` is `public`, which only a workspace owner or
admin can set (`PATCH /projects/{projectId}`; others get 403). Any signed-in user then sees the
name, description, stage, open calls, and the owners and admins whose own profiles are public.
Members, comments, assignees, activity and other milestones are never included, and the
project, task and workspace endpoints still answer 404 to outsiders. Archived projects, and ventures
led by someone the caller blocked or was blocked by, are left out. All three endpoints share the
per-user discovery rate limit.

`GET /ventures/feed` is the Today timeline: one post per public venture (`kind: venture`, dated
when the project was created) and one per open call on it (`kind: open_call`, dated when the
task was created), newest first. It is cursor-paginated (`cursor`, `limit` 1–50, default 20;
`meta.nextCursor` is `null` on the last page, and an invalid cursor is a 400). Each item carries
the venture summary, plus `openCall` for open-call posts. `venture.workspaceId` is set only on
posts from the caller's own teams, which the client already shows as its own asks and updates.

### Saved

| Method | Path                       | Description                                 |
| ------ | -------------------------- | ------------------------------------------- |
| GET    | `/saved`                   | Posts the caller saved, newest save first   |
| PUT    | `/saved`                   | Save a venture or an ask (`kind, targetId`) |
| DELETE | `/saved/{kind}/{targetId}` | Remove a save                               |

Saves belong to the account, so they follow a person across devices. `kind` is `venture`
(`targetId` is the project id) or `ask` (the task id). Anything the caller can see may be saved:
posts from their own teams, and public ventures and their open calls. Saving something they
cannot see is a 404, and saving it twice keeps one save. The list (up to 200) re-checks every
save and leaves out anything since deleted or hidden, and other teams' asks once they close.
Each item carries the title, description, venture name and `open` for asks; `workspaceId` is set
only on the caller's own teams' posts, so the client knows to open the team's own pages instead
of Explore. Removing a save that does not exist succeeds.

### Likes

| Method | Path                       | Description                                 |
| ------ | -------------------------- | ------------------------------------------- |
| GET    | `/likes`                   | Posts the caller liked, newest first        |
| PUT    | `/likes`                   | Like a venture or an ask (`kind, targetId`) |
| DELETE | `/likes/{kind}/{targetId}` | Take back a like                            |

Posts are addressed as for saves (`venture` + project id, `ask` + task id), and only posts the
caller can see may be liked (404 otherwise). The first time someone likes a post, its creator gets
a `post_liked` notification (`data: kind, targetId, actorId, ventureId, workspaceId`); unliking and
liking again does not notify a second time, liking your own post notifies no one, and the creator
can turn the type off in notification preferences. `GET /likes` returns up to 500 likes, enough to
mark the hearts in the feed.

### Tasks

| Method | Path                                   | Description                                                 |
| ------ | -------------------------------------- | ----------------------------------------------------------- |
| POST   | `/projects/{projectId}/tasks`          | Create a task (project members and workspace owners/admins) |
| GET    | `/projects/{projectId}/tasks`          | List tasks with filtering, search and sorting               |
| GET    | `/tasks/{taskId}`                      | Get a task                                                  |
| PATCH  | `/tasks/{taskId}`                      | Update a task                                               |
| DELETE | `/tasks/{taskId}`                      | Delete a task (its creator or a project manager)            |
| POST   | `/tasks/{taskId}/assignees`            | Assign a project member to the task                         |
| DELETE | `/tasks/{taskId}/assignees/{userId}`   | Unassign a user from the task                               |
| GET    | `/tasks/{taskId}/comments`             | List comments (oldest first)                                |
| POST   | `/tasks/{taskId}/comments`             | Comment on a task                                           |
| DELETE | `/tasks/{taskId}/comments/{commentId}` | Delete a comment (its author or a project manager)          |
| GET    | `/tasks/{taskId}/activity`             | Task activity log (newest first)                            |

### Milestones

| Method | Path                                       | Description                                               |
| ------ | ------------------------------------------ | --------------------------------------------------------- |
| GET    | `/projects/{projectId}/milestones`         | List milestones with progress                             |
| POST   | `/projects/{projectId}/milestones`         | Create a milestone                                        |
| GET    | `/milestones/{milestoneId}`                | Get a milestone with its tasks and progress               |
| PATCH  | `/milestones/{milestoneId}`                | Update a milestone                                        |
| DELETE | `/milestones/{milestoneId}`                | Delete a milestone (project manager); its tasks are kept  |
| POST   | `/milestones/{milestoneId}/tasks`          | Associate a task from the same project with the milestone |
| DELETE | `/milestones/{milestoneId}/tasks/{taskId}` | Remove a task from the milestone                          |

### Notifications

| Method | Path                                   | Description                                          |
| ------ | -------------------------------------- | ---------------------------------------------------- |
| GET    | `/notifications`                       | List the current user's notifications (newest first) |
| POST   | `/notifications/read-all`              | Mark all notifications as read                       |
| GET    | `/notifications/preferences`           | Get notification preferences for every type          |
| PUT    | `/notifications/preferences`           | Update notification preferences                      |
| POST   | `/notifications/{notificationId}/read` | Mark one notification as read                        |

### Messaging

Live delivery uses a WebSocket at `GET /api/v1/realtime`; see
[realtime-messaging.md](realtime-messaging.md) for the protocol. Lists here use keyset
pagination: `meta: { nextCursor }` instead of page numbers.

| Method | Path                                               | Description                                           |
| ------ | -------------------------------------------------- | ----------------------------------------------------- |
| GET    | `/conversations`                                   | The caller's conversations, latest activity first     |
| POST   | `/conversations/{conversationId}/accept`           | Accept a message request sent to you                  |
| POST   | `/conversations/{conversationId}/decline`          | Decline a message request (its sender isn't told)     |
| GET    | `/conversations/direct/{userId}`                   | The chat with someone, or null; creates nothing       |
| POST   | `/conversations/direct`                            | Open (200) or create (201) a direct conversation      |
| POST   | `/conversations/groups`                            | Create a group conversation                           |
| GET    | `/conversations/{conversationId}`                  | One conversation with members and unread count        |
| GET    | `/conversations/{conversationId}/messages`         | Message history, newest first                         |
| POST   | `/conversations/{conversationId}/read`             | Mark read up to a message (default: newest)           |
| POST   | `/conversations/{conversationId}/members`          | Add people to a group (owner only)                    |
| DELETE | `/conversations/{conversationId}/members/{userId}` | Remove someone (owner) or leave (yourself)            |
| GET    | `/messages/search`                                 | Search message text across the caller's conversations |

**Message requests.** A direct conversation between people with no accepted connection and no
shared venture team starts as a request (`request.status: pending`). Its first message is the
request and sets `request.requestedById`; after it the sender gets 403 until the recipient
accepts, and the recipient gets 403 replying until they accept (`POST …/accept`; `POST
…/decline` hides it from them, and the sender keeps seeing `pending`). Accepted connections and
teammates skip the request, and connecting or joining the same team later accepts any pending
one. `GET /conversations?box=requests` lists requests (pending ones sent to the caller once they
have a message, and the caller's own); the default `box=direct` lists only accepted
conversations. A direct conversation nobody has written in is listed only for the person who
opened it. Groups, and every conversation made before requests existed, are `accepted`.

## Typed client (Hono RPC)

```ts
import { createApiClient } from '@begin/api';

const api = createApiClient('http://localhost:8787');
const res = await api.api.v1.projects[':projectId'].tasks.$post({
  param: { projectId },
  json: { title: 'Ship onboarding', priority: 'high' },
});
if (res.status === 201) {
  const { data } = await res.json(); // fully typed Task
}
```

`packages/api/src/types.check.ts` asserts a few request/response types at compile time, so
`pnpm typecheck` fails if a route contract changes in a way clients depend on.
