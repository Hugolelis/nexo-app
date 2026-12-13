<img src="docs/NexoLogo.png" alt="Nexo" width="340">

# Nexo

<div align="left">

[![Status](https://img.shields.io/badge/Status-Active-fb923c?style=for-the-badge&labelColor=161616&logoColor=white)]()
[![Version](https://img.shields.io/badge/Version-1.0.0-2a2a2a?style=for-the-badge&labelColor=161616&logoColor=white)]()
[![License](https://img.shields.io/badge/License-MIT-2a2a2a?style=for-the-badge&labelColor=161616&logoColor=white)](LICENSE)

</div>

> **Nexo** is a social platform for gamers: discover games, track your library, rate what you played, and follow what your friends are playing. A Fastify + PostgreSQL REST API with an IGDB-backed catalog cache, and an Expo app that runs on iOS, Android, and the web from one codebase.

---

<details>
<summary><strong>Table of Contents</strong></summary>

- [About](#about)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture & Design Decisions](#architecture--design-decisions)
- [Getting Started](#getting-started)
- [Usage](#usage)
- [API Reference](#api-reference)
- [Rate Limiting](#rate-limiting)
- [Testing & CI](#testing--ci)
- [Deployment](#deployment)
- [Authors](#authors)
- [License](#license)

</details>

---

## About

Game tracking usually lives in spreadsheets or in platforms that only cover one store. Nexo brings the catalog, a personal library, reviews, and a social feed into one place, with the game data pulled from IGDB so nobody has to type it in.

The main technical challenge was depending on a third-party catalog without depending on its uptime: every IGDB result is cached in PostgreSQL and reads always come from the cache, so the app keeps working when IGDB is slow or down. On top of that sits a full account lifecycle (rotating refresh tokens, per-session revocation, password reset) and a role hierarchy for moderation.

Nexo started as a team project; the backend README in [`backend/README.md`](backend/README.md) keeps the full operational reference in Portuguese.

---

## Features

| Capability | Description |
|---|---|
| **Accounts** | Sign up and sign in with username or email; Argon2 password hashing |
| **Sessions** | Short-lived JWT access token (15 min) and a rotating refresh token, with per-session or all-session logout |
| **Password reset** | Email link with a random token stored only as a hash |
| **Game catalog** | Search, filters, pagination, and trending games from IGDB, cached in PostgreSQL |
| **Library** | Per-game status (want to play, playing, completed, tried, abandoned), progress, and favorites |
| **Custom lists** | User collections with games added and removed individually, public or private |
| **Reviews** | Score and text published immediately, with after-the-fact moderation and user reports |
| **Social** | Public profiles with stats, follow/unfollow, user search, and an activity feed with discovery for new users |
| **Notifications** | Typed notifications with unread count |
| **Media uploads** | Avatar and banner (JPEG, PNG, or WebP up to 5 MB), validated by magic bytes |
| **Administration** | Metrics dashboard, user blocking, moderation queue, report handling, and an audit log |
| **Roles** | User, admin, and master; only master can promote, demote, and ban |
| **Interactive docs** | OpenAPI contract with Swagger UI at `/docs`, plus a Postman collection |

---

## Tech Stack

**Backend** (`backend/`)
- **Runtime/Language:** Node.js 22 + TypeScript 5.9
- **Framework:** Fastify 5
- **Database/Storage:** PostgreSQL 16 + Prisma 7, local volume for uploads
- **Auth:** `@fastify/jwt`, Argon2
- **Key dependencies:** IGDB/Twitch API, Nodemailer (SMTP), Pino, `@fastify/rate-limit`, `@fastify/swagger`
- **Tooling:** Vitest, Biome, Docker multi-stage

**Frontend** (`frontend/`)
- **Framework:** Expo 57 + React Native 0.86 + React 19
- **Routing:** Expo Router (file-based)
- **Language:** TypeScript

---

## Architecture & Design Decisions

```
┌──────────────────────┐        HTTPS / JSON        ┌──────────────────────┐
│  Expo app            │ ─────────────────────────▶ │  Fastify API         │
│  (iOS, Android, Web) │ ◀───────────────────────── │  /api/*  ·  /docs    │
└──────────────────────┘                            └─────────┬────────────┘
                                                              │ Prisma
                                          ┌───────────────────┼──────────────────┐
                                          ▼                   ▼                  ▼
                                   ┌─────────────┐   ┌────────────────┐   ┌─────────────┐
                                   │ PostgreSQL  │   │ IGDB / Twitch  │   │ SMTP        │
                                   │ data+cache  │   │ catalog        │   │ reset email │
                                   └─────────────┘   └────────────────┘   └─────────────┘
```

```
.
├── .github/workflows/nexo_ci.yml   # CI pipeline (GitHub Actions)
├── backend/
│   ├── src/
│   │   ├── modules/                # One folder per feature: admin, auth, games, health, library,
│   │   │                           # master, me, notification, reviews, search, social, users
│   │   ├── shared/                 # config, DTOs, errors, middlewares, infrastructure, integrations
│   │   ├── scripts/                # sync-games, translate-descriptions
│   │   └── tests/                  # Integration tests (Vitest), one file per module
│   ├── prisma/                     # Schema, migrations, and seeds
│   ├── scripts/                    # deploy, backup, restore, cron, Azure Pipelines
│   ├── postman/                    # API collection
│   ├── Dockerfile
│   └── docker-compose.yml
└── frontend/
    ├── app/                        # Screens (Expo Router): (auth), (tabs), games/[id], list/[id], social/[username]
    ├── components/                 # Reusable UI components
    ├── context/                    # AuthContext and ToastContext
    ├── services/                   # API clients (auth, games, library, me, social, ...)
    └── hooks/ · constants/ · types/
```

Each backend module keeps its own routes, controller, service, interfaces, errors, and Swagger schemas side by side. Larger use cases live in an `application/` folder inside the module, and technical integrations (Prisma, transactions, local storage) live in `shared/infrastructure`.

**Why this shape:** organizing by feature instead of by layer keeps every change to, say, reviews inside one folder, which matters once there are a dozen domains. Fastify was chosen over Express for lower overhead and native JSON Schema validation, which also feeds the OpenAPI contract, so the docs can't drift from the validation. The IGDB integration is read-through: the API always answers from PostgreSQL and only refreshes from IGDB on an empty search or an expired cache entry, which turns a third-party outage into stale data instead of errors. Refresh tokens are stored per session so a password change can revoke every other device. On the client, the API URL is derived from the host the Expo dev server is reached from, so testing on a phone on the same network needs no configuration.

**Known limitations:**
- Uploads are stored on a local volume (`backend/public`), so the API can't run as more than one replica until that moves to shared object storage.
- The migration history was squashed into a baseline meant for fresh databases; upgrading an older install needs a hand-written incremental migration.
- Only the backend has automated tests; the frontend has linting but no test suite.
- The frontend still has two rate-a-game screens (`rate-game` and `nexo-avaliar-jogo`) from an in-progress redesign.
- API error messages are in Portuguese.

---

## Getting Started

### Prerequisites

- Node.js 22.12+ (or 24+) and npm
- Docker and Docker Compose (recommended for the API and database)
- PostgreSQL 16, only if running the backend without Docker
- Expo Go, an Android emulator, or an iOS simulator (the web build runs in the browser)
- Twitch/IGDB credentials, to sync the game catalog
- An SMTP server, to send password reset links

### Installation

```bash
git clone https://github.com/Hugolelis/nexo-app.git
cd nexo-app
```

### Environment Variables

Create `backend/.env` (it is git-ignored). Minimum for a local Docker run:

```env
POSTGRES_USER=nexo
POSTGRES_PASSWORD=a-strong-local-password
POSTGRES_DB=nexo
DATABASE_URL=postgresql://nexo:a-strong-local-password@db:5432/nexo?schema=public
SECRET=a-secret-with-at-least-32-characters
```

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | - | PostgreSQL connection string (required) |
| `SECRET` | - | JWT secret, at least 32 characters; the API refuses to start otherwise (required) |
| `PORT`, `HOST` | `3000`, `0.0.0.0` | HTTP port and host |
| `CORS_ORIGINS` | - | Allowed origins, comma-separated (required in production) |
| `TRUST_PROXY` | - | Trusted proxies or CIDRs |
| `TOKEN_EXPIRES` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_EXPIRES` | `7d` | Session lifetime |
| `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` | - | Twitch application credentials for the catalog |
| `IGDB_CACHE_TTL_MINUTES` | `1440` | Catalog cache lifetime |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | - | Password reset email delivery |
| `APP_URL` | - | Base URL used in the reset email link |
| `MASTER_EMAIL`, `MASTER_PASSWORD` | - | Creates the first master user (password with 12+ characters) |
| `API_BIND_ADDRESS` | `127.0.0.1` | Compose bind address; set `0.0.0.0` only to test from a phone on a trusted network |
| `EXPO_PUBLIC_API_URL` | derived | Frontend only (`frontend/.env`): overrides the API URL, e.g. to point at a deployed backend |

### Running locally

**1. API and database (Docker):**

```bash
cd backend
docker compose up --build -d
curl http://127.0.0.1:3000/api/verify/ready
```

Compose starts PostgreSQL, runs migrations and seeds, and only then starts the API at `http://127.0.0.1:3000`, with Swagger UI at `/docs`.

<details>
<summary>Without Docker</summary>

```bash
cd backend
npm install
npm run generate        # Prisma Client
npm run migrate:deploy  # apply migrations
npm run sync:seeds      # roles, version, and master user
npm run dev             # API with reload at http://localhost:3000
```

</details>

**2. App (Expo):**

```bash
cd frontend
npm install
npm start               # then press w (web), a (Android), i (iOS), or scan the QR code with Expo Go
```

---

## Usage

### Create an account

```bash
curl -X POST http://127.0.0.1:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "hugo", "email": "hugo@example.com", "password": "a-strong-password", "confirmPassword": "a-strong-password"}'
```
```json
{ "tokenType": "Bearer", "token": "eyJhbGciOi...", "refreshToken": "4f9c1e...", "expiresIn": "15m" }
```

### Sign in with username or email

```bash
curl -X POST http://127.0.0.1:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier": "hugo", "password": "a-strong-password"}'
```

### Browse trending games

```bash
curl http://127.0.0.1:3000/api/games/trending
```

### Add a game to your library

```bash
curl -X PUT http://127.0.0.1:3000/api/library/games/1942 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"status": "playing"}'
```

The full request and response schemas for every route are in Swagger UI at `/docs`, and [`backend/postman/nexo-api.postman_collection.json`](backend/postman/nexo-api.postman_collection.json) captures tokens automatically after register, login, and refresh.

---

## API Reference

All routes are under the `/api` prefix. `/api/admin/*` requires admin or master; `/api/master/*` requires master.

| Area | Method | Endpoint | Description |
|---|---|---|---|
| Health | `GET` | `/verify/health`, `/verify/ready`, `/verify/ping` | Liveness, readiness (with PostgreSQL), and ping |
| Auth | `POST` | `/auth/register`, `/auth/login` | Create account / sign in, returns a session |
| | `POST` | `/auth/refresh`, `/auth/logout` | Rotate refresh token / revoke one or all sessions |
| | `POST` | `/auth/forgot-password`, `/auth/reset-password` | Request and consume a reset token |
| Account | `GET` `PUT` `DELETE` | `/me` | Read, update (JSON or multipart with avatar/banner), or delete the account |
| | `PUT` | `/me/password` | Change password and revoke other sessions |
| Games | `GET` | `/games`, `/games/search`, `/games/trending` | Paginated catalog, search, and trending |
| | `GET` | `/games/:id`, `/games/:id/reviews` | Details (with the user's state when signed in) and approved reviews |
| Library | `GET` | `/library/games`, `/library/favorites` | User library and favorites |
| | `PUT` `DELETE` | `/library/games/:gameId` | Upsert or remove a library entry |
| | `GET` `POST` `PATCH` `DELETE` | `/library/lists`, `/library/lists/:id` | Custom lists |
| | `PUT` `DELETE` | `/library/lists/:id/games/:gameId` | Add or remove a game from a list |
| Reviews | `POST` | `/reviews/game/:gameId` | Publish a review |
| | `PATCH` `DELETE` | `/reviews/:id` | Edit or delete your own review |
| | `POST` | `/reviews/:id/reports` | Report a review |
| Social | `GET` | `/users/:username` (+ `/reviews`, `/stats`, `/lists`) | Public profile data |
| | `GET` | `/search/users` | Search users by username |
| | `POST` `DELETE` | `/social/:username/follow` | Follow or unfollow |
| | `GET` | `/social/:username/followers`, `/social/:username/following`, `/social/feed` | Social graph and feed |
| Notifications | `GET` `PATCH` `DELETE` | `/notification`, `/notification/:id/read`, `/notification/read-all`, `/notification/delete/:id`, `/notification/delete-all` | List, mark as read, and remove |
| Admin | `GET` | `/admin/dashboard`, `/admin/user-all`, `/admin/reviews`, `/admin/reports` | Metrics, users, moderation queue, and reports |
| | `POST` `DELETE` `PATCH` | `/admin/users/:id/block`, `/admin/reviews/:id/moderation`, `/admin/reports/:id` | Block users, moderate reviews, resolve reports |
| Master | `PATCH` | `/master/user/:id/promote`, `/master/user/:id/demote`, `/master/user/:id/ban` | Manage roles and bans |

---

## Rate Limiting

| Scope | Limit |
|---|---|
| Global | 300 requests per minute per IP |
| `POST /auth/register`, `POST /auth/login` | 5 requests per minute |
| `POST /auth/refresh` | 10 requests per minute |
| Profile uploads (`PUT /me` with files) | 5 requests per hour |

When a limit is exceeded the API responds with `429 Too Many Requests`.

---

## Testing & CI

Backend tests are integration tests (Vitest) that run against a real PostgreSQL database, one suite per module.

```bash
docker run -d --rm --name nexo-test-db \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=nexo_test \
  -p 5432:5432 postgres:16-alpine

cd backend
export NODE_ENV=test
export DATABASE_URL='postgresql://postgres:postgres@localhost:5432/nexo_test?schema=public'
export SECRET=ci-only-secret-with-at-least-32-characters
npm run migrate:deploy && npm run sync:seeds
npm test                # or npm run test:coverage
```

The [GitHub Actions pipeline](.github/workflows/nexo_ci.yml) runs on pushes to `main` and `develop` and on pull requests to `main`:

| Job | Steps |
|---|---|
| `verify` | `npm ci`, `npm audit` (production, high severity), Prisma generate, Biome format check, typecheck, migrations on an empty PostgreSQL 16, seeds, tests, build, and a drift check between migrations and `schema.prisma` |
| `docker` | Builds the API image after `verify` passes |

An equivalent Azure Pipelines definition lives in `backend/scripts/azure-pipelines.yml`.

---

## Deployment

The backend ships as Docker images. `docker-compose.yml` defines PostgreSQL, a migrations/seeds job that must finish before the API starts, the API itself (compiled JavaScript only), and a `tools` profile for backups.

```bash
cd backend
./scripts/deploy.sh             # validate, back up, rebuild, and start everything
./scripts/deploy.sh --pull      # update the Git checkout first (clean tree only)
./scripts/deploy.sh --no-backup # skip the backup (throwaway environments)
```

The script never deletes volumes. In production, terminate TLS at the reverse proxy and list it in `TRUST_PROXY`, set `CORS_ORIGINS`, use separate `MIGRATION_DATABASE_URL` (schema owner) and `APP_DATABASE_URL` (DML-only role), and schedule `npm run sync:games:prod` to keep the catalog fresh. Backup, restore, and cron setup are documented in [`backend/README.md`](backend/README.md).

---

## Authors

<table>
  <tr>
    <td align="center">
      <a href="https://github.com/Hugolelis">
        <img src="https://github.com/Hugolelis.png?size=100" width="100" alt="Hugolelis" /><br />
        <sub><b>Hugolelis</b></sub>
      </a>
    </td>
    <td align="center">
      <a href="https://github.com/vicentgui">
        <img src="https://github.com/vicentgui.png?size=100" width="100" alt="vicentgui" /><br />
        <sub><b>vicentgui</b></sub>
      </a>
    </td>
    <td align="center">
      <a href="https://github.com/PauloOliver">
        <img src="https://github.com/PauloOliver.png?size=100" width="100" alt="PauloOliver" /><br />
        <sub><b>PauloOliver</b></sub>
      </a>
    </td>
  </tr>
</table>

---

## License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for more information.
