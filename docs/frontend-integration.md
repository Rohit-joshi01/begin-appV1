# Frontend ↔ API integration

How each Begin screen (`apps/web`) maps onto the existing Begin API (`apps/server`, unchanged), what
is stored where, and which APIs the design needs that the backend does not have yet.

## Request path

```
Production (https://getbegin.me, one origin):
browser ──/api/*──────────────────────────────────▶ Begin API Worker ──▶ Turso
browser ──/*──▶ web Worker (SSR) ── API service binding, caller's cookie only ──┘

Local development (no service binding):
browser ──/api/*──▶ web Worker proxy route (/api/auth, /api/v1 only) ──▶ API (localhost:8787)
```

- The browser only ever talks to the web origin. It never calls Turso and never holds a database
  credential. Server code gets `API_URL`, `REALTIME_URL` and the `API` service binding as Worker
  bindings for each request (`src/lib/server/env.server.ts`); nothing reads `process.env`.
- `app/routes/api-proxy.ts` → `lib/server/proxy.server.ts` forwards only `/api/auth/*` and
  `/api/v1/*`, only a short allow-list of request headers, and passes `Set-Cookie` back, so the
  Better Auth cookie is first-party. `BETTER_AUTH_URL` must therefore be the **web** origin and
  `CORS_ORIGINS` must include it.
- **Production:** Cloudflare routes `getbegin.me/api/*` straight to the API Worker, so the
  proxy route serves only local development. On a workers.dev preview (no routes), the web Worker
  hands `/api/*`, including WebSockets, to the API Worker over the service binding before React
  Router runs (`passToApi`). The API's rate limiter keys on `cf-connecting-ip`, and SSR calls
  forward the visitor's address (`withClientIp`), so limits stay per visitor.
- SSR loaders use `createServerApi` (forwards only that request's cookie). Each request gets its
  own API client, QueryClient and Zustand stores; nothing is shared between requests.
- In-app navigation is cache-first. Each `/app` route's `clientLoader` opens the page straight
  from the browser's QueryClient when it already holds every query the page renders from
  (`cached()` in `app/cache-first.ts`); stale queries then refresh in the background. Only a
  page whose data isn't in memory yet calls its server loader. Those cached opens skip the
  server's session check, so a 401 from any query on an `/app` page sends the person to
  `/login?next=…` (`loginRedirect` in `QueryProvider.tsx`).
- The root and app-layout loaders don't re-run when moving between `/app` pages or changing
  their search params (`stayWithinApp` in `app/revalidate.ts`); they did, and cost every click
  a server round trip. Log in, log out and form submissions still revalidate them.
  `tests/e2e/navigation.spec.ts` fails if an in-app click starts a `.data` request again.

## Screens → endpoints

| Screen                 | Reads                                                                                                                                              | Writes                                                                                                                                                                                                    |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign up / Log in       | `GET /api/auth/get-session`                                                                                                                        | `POST /api/auth/sign-up/email`, `/sign-in/email`, `/sign-in/social` (Google, GitHub), `POST /logout` → `/api/auth/sign-out`                                                                               |
| Onboarding, My page    | `GET /users/me`, `GET /profiles/me`                                                                                                                | `PATCH /users/me`, `POST/PATCH /profiles/me`, `POST/DELETE /profiles/me/skills`, `/interests`, `/social-links`                                                                                            |
| Settings               | as above, `GET /saved` (Saved)                                                                                                                     | `PATCH /profiles/me` (`isPublic`, headline without hidden year/branch), `DELETE /saved/:kind/:targetId`                                                                                                   |
| Today                  | `GET /people`, `GET /workspaces` (+ per venture below), `GET /notifications`, `GET /ventures/feed?cursor` (timeline), `GET /saved`, `GET /likes`   | `PUT /likes`, `DELETE /likes/:kind/:targetId` (Like), `PUT /saved`, `DELETE /saved/:kind/:targetId` (Save), ⋯ menu on your own posts: `DELETE /tasks/:id`, `DELETE /workspaces/:id`                       |
| People, Campus map     | `GET /people?q&pageSize=100`, `GET /people/:userId`                                                                                                | —                                                                                                                                                                                                         |
| Ventures (list/detail) | `GET /workspaces`, `/workspaces/:id/projects`, `/workspaces/:id/members`, `/projects/:id/milestones`, `/tasks`, `/members`                         | `PATCH /milestones/:id` (stage), `POST /projects/:id/members` (Add to the page), `POST /workspaces/:id/invitations`, `DELETE /workspaces/:id` (owner)                                                     |
| Explore (Ventures tab) | `GET /ventures?q&page`, `GET /ventures/:projectId`                                                                                                 | `PATCH /projects/:id` `visibility` (owners and admins, from the team's own page)                                                                                                                          |
| Start a venture        | —                                                                                                                                                  | `POST /workspaces`, `POST /workspaces/:id/projects`, 4 × `POST /projects/:id/milestones` (+ `PATCH` earlier stages); on failure `DELETE /workspaces/:id`                                                  |
| Open calls             | as Ventures                                                                                                                                        | `POST /projects/:id/tasks` (Post an ask), `POST /tasks/:id/assignees` (I can help), `DELETE /tasks/:id/assignees/:userId` (undo), `PATCH /tasks/:id` `status: done` (Close), `DELETE /tasks/:id` (Delete) |
| Requests               | `GET /invitations` (Received), `GET /workspaces/:id/invitations` (Sent)                                                                            | `POST /invitations/:id/accept`, `POST /invitations/:id/decline`, `DELETE /workspaces/:id/invitations/:id` (Withdraw)                                                                                      |
| Messages               | `GET /conversations?box=direct\|requests`, `GET /conversations/direct/:userId`, `GET /tasks/:id/comments`, `GET /notifications` (`task_commented`) | `POST /conversations/direct`, `POST /conversations/:id/accept\|decline`, `POST /tasks/:id/comments`, `POST /notifications/:id/read`                                                                       |
| Updates                | ventures + `GET /notifications`                                                                                                                    | `POST /notifications/:id/read`, `POST /notifications/read-all`                                                                                                                                            |
| Search                 | `GET /people?q`; `GET /ventures?q`; the caller's own ventures and asks are searched on the client                                                  | —                                                                                                                                                                                                         |

All `/…` paths above are under `/api/v1` unless they start with `/api/auth`.

## How design concepts map onto the API

- **Venture** = a workspace (team, roles, invitations) plus its first project (the venture's
  "page"). The **four stages** (Idea, Building MVP, Launched, Has users) are that project's
  milestones; the current stage is the first one not completed.
- **Open call / ask** = a task on the venture's project in status `todo`, `in_progress` or
  `in_review`. "I can help" assigns the caller; clicking "You are helping" unassigns them.
  "I can help", "See the venture" and "Talk about it" show only on asks someone else posted, and
  only to people who chose "I want to join a team" (`cameToJoin` in `features/today/meet.ts`).
  Someone already helping keeps "You are helping" so they can undo it.
- **Message requests** = Messages → Requests (`/app/messages?tab=requests`). Clicking a person's
  name on a feed post, or any "Message …" link, goes to `/app/messages?with=<userId>`: it opens
  the chat you have, or a new one that is created when its first message is sent. For someone
  you aren't connected with, that message is the request and the chat moves to Requests. The sender then waits; the recipient sees Accept / Decline instead of
  the composer, and accepting moves the chat to Direct messages for both.
- **Profile card** (`features/people/PersonHoverCard.tsx`, mounted once in `AppShell`) = `GET
/people/:userId`, shown when the mouse rests on someone's name or picture. To give a new place
  the card, spread `personHover(userId)` on the name and pass `hover` to `PersonAvatar`. It is a
  mouse shortcut: clicks do what they did, and touch and the keyboard use the profile panel.
- **Explore** (`/app/ventures?tab=explore`) = `GET /ventures`: projects with `visibility: public`.
  New ventures are `workspace` (team only); "Show on Explore" switches between the two.
- **Today timeline** (`/app`) = your teams' asks and updates merged with `GET /ventures/feed`,
  the public posts of other teams, newest first. More pages load as the end scrolls into view
  (with a "Show more" button as the fallback). While older pages are still to come, your own
  items older than the last loaded post wait, so the order stays right as the feed grows.
- **Today's side column follows the onboarding choice** (`features/today/meet.ts`). "I want to
  join a team" shows **Ventures to join**: the top three of `GET /ventures` page 1, without your
  own teams' ventures. Ventures with open calls come first, then ventures whose topics match
  your skills or interests. Each row links to the venture and has a Hello button to message its
  lead. "I have an idea" keeps **Meet someone** (people). The choice is kept on the
  device (`begin-local` extras); when it is missing, an "Open to join" availability on the
  profile counts as joining.
- **Contributing needs project membership.** The API lets only workspace owners/admins and
  project members take a task or comment on it. Accepting an invitation makes someone a
  workspace member only, so owners and admins get an **Add to the page** button, and members who
  are not on the page see a notice instead of "I can help" or the message box.
- **Requests** are venture invitations, sent to the email of someone who is on Begin. They wait
  under Requests in the invited person's account, who joins the team by accepting.
- **Messages** are the comment threads on asks. The API notifies assignees about comments, not
  the ask's creator.
- **Notifications** use the API's words ("workspace", "task"); `features/updates/notification-text.ts`
  maps them to Begin's words and the screen that handles each one.

## Fields carried in text

Until the API has dedicated columns, some design fields are written as readable trailing
`Key: value` lines (`lib/text-fields.ts`), so any other client still shows sensible text:

| Design field                                  | Stored in                         | Format                                                       |
| --------------------------------------------- | --------------------------------- | ------------------------------------------------------------ |
| Branch, year, weekly hours, availability      | `profile.headline`                | `CSE · 2nd year · 3 h a week · Open to join`                 |
| Looking for                                   | `profile.bio`                     | `Looking for: designer, co-founder`                          |
| College                                       | `profile.location`                | a name from `lib/colleges.ts`, or typed after picking Other  |
| Something you made                            | social link with platform `other` | URL                                                          |
| One line, problem, idea, topics               | `project.description`             | `## The problem` / `## The idea` / `Topics: …`               |
| Ask skills, hours, kind of role, what you get | `task.description`                | `Skills: …`, `Hours a week: …`, `Role: …`, `What you get: …` |

Onboarding's "Finish my page" needs a name, college, year, branch, bio and at least one skill
(`REQUIRED_FIELDS` in `features/profile/schema.ts`); My page saves incomplete pages too.

## Kept on this device only

`stores/local.ts` (localStorage, labelled "saved on this device" in the UI): year/branch while hidden from the headline, the
onboarding start choice, and the desktop-alerts preference. Saved posts (ventures and asks) are
on the account (`/saved`); posts saved in a browser before that are moved to the account the next
time Today opens (`features/saved/useSaved.ts`). Likes (the heart, which replaced the device-only
"Relate" mark) are on the account too (`/likes`), and tell the post's creator.

## Desktop alerts

Settings → Alerts shows browser pop-ups for new notifications, messages and message requests while
the person is in another tab or app (`hooks/useDesktopAlerts.ts`, fed by `AppShell`). Messages come
over the realtime connection at once; notifications are checked every minute, also in the background
while alerts are on. Begin has to be open in a tab: alerts with Begin closed would need Web Push (a
service worker, VAPID keys and stored subscriptions).

## Missing APIs

The UI says plainly when one of these is reached; nothing pretends to succeed.

1. **Searching other teams' open calls** — ventures their team put on Explore can be browsed and
   searched, with their open calls on each page, but open calls themselves are not searchable, and
   Open calls and Today show only ventures the caller belongs to.
2. **Like counts** — the feed shows whether you liked a post, not how many people did.
3. **Profile fields**: branch, year, weekly hours, availability, looking for, privacy flags.
4. **Ask creators are not notified of comments** (only assignees are).

## Tests that cover this

- `tests/integration/data-layer.test.ts` runs every function above against the real API app
  in-process on an isolated libSQL file database.
- `tests/integration/screens.test.tsx`, `auth-and-forms.test.tsx`, `ssr.test.tsx` and
  `server-side.test.ts` render the screens, forms, SSR output and middleware against the same backend.
- `tests/e2e/*.spec.ts` run the production build in Chromium against a freshly seeded local API.
