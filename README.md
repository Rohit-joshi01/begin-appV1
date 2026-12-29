# begin-app

Community for early stage teams.

Begin is a community-powered venture execution workspace: founders create workspaces, run
projects, tasks and milestones with their team, and discover collaborators.

This repository contains the backend (a Hono API on Cloudflare Workers), the React Router SSR
web app (`apps/web`, also a Cloudflare Worker; see its README) and shared packages. Production
runs at https://getbegin.me. See [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md).

## Stack

TypeScript · Hono 5 + `@hono/zod-openapi` · React 19 + React Router 8 (SSR) · Cloudflare Workers
(Durable Objects, Rate Limiting, service bindings, `@cloudflare/vite-plugin`) · Turso (libSQL) ·
Drizzle ORM and Drizzle Kit · Better Auth · Zod 4 · pnpm workspaces · Turborepo · Vitest ·
Playwright · ESLint · Prettier

## Getting started

Requirements: Node.js ≥ 22.13 and pnpm 11 (`corepack enable` picks up the pinned version).

```bash
pnpm install

# 1. A database. Either a Turso database, or a local libSQL server:
#    turso dev --db-file local.db        # serves http://127.0.0.1:8080
# 2. Local settings and secrets:
cp .env.example .env                     # then fill in the values
# 3. Create the tables, then check the database:
pnpm db:migrate
pnpm db:check
# 4. Run the API (http://localhost:8787) and the web app (http://localhost:5173), both in workerd
pnpm dev
```

Useful URLs while `pnpm dev` runs:

- `GET http://localhost:8787/api/v1/health`
- `GET http://localhost:8787/api/v1/openapi.json`
- `POST http://localhost:8787/api/auth/sign-up/email`

## Scripts

| Command                          | What it does                                                           |
| -------------------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`                       | API (`wrangler dev`, :8787) and web (Vite + workerd, :5173) together   |
| `pnpm dev:api` / `dev:web`       | One side only                                                          |
| `pnpm build`                     | Builds both Workers for local use (API: `wrangler deploy --dry-run`)   |
| `pnpm build:prod`                | Production builds of both Workers, no upload                           |
| `pnpm deploy:api` / `deploy:web` | Deploys `begin-server-production` / `begin-web-production`             |
| `pnpm deploy:preview`            | Deploys both preview Workers to workers.dev                            |
| `pnpm test:e2e`                  | Playwright against the built web Worker in workerd                     |
| `pnpm lint` / `lint:fix`         | ESLint (type-aware) in every package                                   |
| `pnpm typecheck`                 | `tsc --noEmit` in every package (server source and tests separately)   |
| `pnpm test`                      | All Vitest projects: unit, integration, api                            |
| `pnpm test:unit`                 | Pure logic tests, no database                                          |
| `pnpm test:integration`          | Database and HTTP tests against isolated libSQL databases              |
| `pnpm test:coverage`             | All tests with V8 coverage; fails below 80% on any metric              |
| `pnpm format` / `format:check`   | Prettier write / verify                                                |
| `pnpm check`                     | format:check → lint → typecheck → test:unit → test:integration → build |
| `pnpm db:generate`               | Generate a migration from schema changes                               |
| `pnpm db:migrate`                | Apply migrations to `TURSO_DATABASE_URL`                               |
| `pnpm db:check`                  | Verify the connection, tables, foreign keys and transactions           |

## Configuration

Values are Worker bindings, not `process.env`. Locally the API reads the repository root `.env`;
in preview and production, plain values live in `apps/server/wrangler.jsonc` (`env.preview`,
`env.production`) and secrets are set with `wrangler secret put NAME --env <environment>`. The web
Worker holds no secrets; its settings (`API_URL`, `REALTIME_URL`, the `API` service binding) are
in `apps/web/wrangler.jsonc`, with local overrides in `apps/web/.dev.vars`.

| Name                                        | Required | Notes                                                                                                                             |
| ------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `TURSO_DATABASE_URL`                        | yes      | `libsql://…`, `https://…` or `http://127.0.0.1:8080` locally                                                                      |
| `TURSO_AUTH_TOKEN`                          | Turso    | Not needed for a local `turso dev` server                                                                                         |
| `BETTER_AUTH_SECRET`                        | yes      | ≥ 32 random characters (`openssl rand -base64 32`)                                                                                |
| `BETTER_AUTH_URL`                           | yes      | Origin the browser uses (the web origin, which serves `/api/auth`); `https://` turns on `Secure` cookies                          |
| `CORS_ORIGINS`                              | yes      | Comma-separated frontend origins                                                                                                  |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | optional | Google sign-in is enabled only when both are set                                                                                  |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | optional | GitHub sign-in is enabled only when both are set                                                                                  |
| `RESEND_API_KEY`                            | optional | Turns on email verification and password reset, with codes sent through [Resend](https://resend.com)                              |
| `EMAIL_FROM`                                | optional | Sender of those emails, on a domain verified in Resend. Default: Resend's test sender, which only reaches your own Resend address |

OAuth callback URLs to register with the providers:
`{BETTER_AUTH_URL}/api/auth/callback/google` and `{BETTER_AUTH_URL}/api/auth/callback/github`.

The Workers Rate Limiting bindings `AUTH_RATE_LIMITER`, `DISCOVERY_RATE_LIMITER`,
`WRITE_RATE_LIMITER` and `API_RATE_LIMITER` and the `REALTIME_HUB` Durable Object are declared in `apps/server/wrangler.jsonc`.

## CI/CD

`.github/workflows/ci.yml` runs on pull requests and pushes to `main`: frozen install,
format check, lint, typecheck, tests, coverage thresholds and the Worker build. Any failing
step fails the run. The `deploy` job runs only after all checks pass, only on `main`, and only
when the repository variable `DEPLOY_ENABLED=true` is set together with the secrets
`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. It
applies pending migrations, then deploys the API Worker, then the web Worker.

## Documentation

- [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md): Cloudflare account, DNS, secrets, OAuth,
  preview and production deploys, database migration, rollback, troubleshooting

- [docs/architecture.md](docs/architecture.md): modules, request flow, authorization model,
  security
- [docs/database.md](docs/database.md): tables, relationships, deletion behaviour, migrations
- [docs/api.md](docs/api.md): conventions, error codes, every endpoint, typed client
- [docs/discovery.md](docs/discovery.md): hyperlocal people discovery: location, search,
  ranking, privacy model, API, scaling
- [docs/realtime-messaging.md](docs/realtime-messaging.md): direct and group messaging,
  WebSocket protocol, auth flow, deployment, scaling limits, troubleshooting

## Running Locally

### Prerequisites

- Node.js `>=22.13.0`
- `pnpm` (`11.7.0`)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start the API and the web app

Everything at once (API on Turso from `.env` via `wrangler dev`, web app with SSR in workerd):

```bash
pnpm dev
```

Or start each side yourself, for example with the seeded local API (no Turso needed):

```bash
pnpm dev:api:local   # terminal 1: API on a throwaway local database, six sample students
pnpm dev:web         # terminal 2: web app
```

The web app will be available at `http://localhost:5173`.

### Production build, run locally (optional)

```bash
pnpm --filter @begin/web build
pnpm --filter @begin/web preview   # the built Worker in workerd, as deployed
```
