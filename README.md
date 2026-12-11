# JobTracker

JobTracker is a web app for keeping track of job applications. Applications live on a Kanban board, a dashboard shows where things stand, and each application can carry notes, tags, attachments and a follow-up date. There are also a few optional helpers: AI tools for resumes and cover letters, a Gmail scan that moves applications forward when a reply arrives, and a small Chrome extension for saving postings from LinkedIn and Naukri.

## Features

- Kanban board with drag and drop, plus a list view with search, filters, sorting and pagination
- Dashboard and analytics: totals, success rate, applications over time, breakdown by source and location type
- Per-application notes, tags, file attachments and a status timeline
- Follow-up reminders, with a daily email digest if SMTP is configured, and calendar links for interviews
- CSV export of all applications
- Sign in with email and password, or with Google (Google accounts can also set a password later in Settings after re-verifying with Google)
- AI tools: resume match score, cover letter, interview questions, and a parser that turns a pasted job posting into a new application
- Gmail scan (read-only) that detects interview, offer and rejection emails and updates the matching application
- Chrome extension that saves a posting with one click

## Tech stack

| Part | What it uses |
|---|---|
| Backend | Java 17, Spring Boot 3.3, Spring Security, Spring Data JPA |
| Database | MySQL 8, schema managed with Flyway |
| Frontend | React 19, Vite, Tailwind CSS, Recharts |
| Auth | JWT access tokens and rotating refresh tokens |
| Serving | nginx in front of the API and the built frontend |
| Packaging | Docker Compose |
| Tests | JUnit 5 and MockMvc (H2), Vitest, ESLint |

## Repository layout

```
backend/            Spring Boot API
frontend/           React app (Vite)
chrome-extension/   Browser extension for saving postings
docker-compose.yml  MySQL, backend and nginx
.env.example        List of settings the app reads
```

## Running with Docker

```bash
cp .env.example .env
# fill in DB_PASSWORD, DB_ROOT_PASSWORD and JWT_SECRET
# (generate the secret with: openssl rand -base64 64)
# set CORS_ALLOWED_ORIGINS and FRONTEND_URL to the address people will open
docker compose up --build -d
```

Then open `http://localhost`. Only nginx is exposed. MySQL and the API are reachable from inside the Compose network only, and nginx forwards `/api` to the backend, so the frontend needs no API URL.

For a public server, put HTTPS in front of it (Caddy, a cloud load balancer, or certbot with nginx).

## Running locally for development

You need Java 17+, Node 20+ and a MySQL 8 server.

1. Create an empty database:

   ```sql
   CREATE DATABASE jobtracker CHARACTER SET utf8mb4;
   ```

2. Create `backend/src/main/resources/application-local.yml` with your own values. The file is in `.gitignore`, so it stays on your machine:

   ```yaml
   spring:
     datasource:
       url: jdbc:mysql://localhost:3306/jobtracker?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
       username: root
       password: your-db-password
   app:
     ai:
       api-key: your-ai-key          # optional
     google:
       client-id: your-client-id     # optional
       client-secret: your-secret    # optional
   ```

3. Start the backend with the `dev` and `local` profiles. The `dev` profile supplies a throwaway JWT secret.

   ```bash
   cd backend
   ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev,local
   ```

4. Start the frontend:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

   Vite serves the app on `http://localhost:5173` and proxies `/api` to port 8080. If you use Google sign-in, put your client ID in `frontend/.env` as `VITE_GOOGLE_CLIENT_ID`.

Flyway creates all tables the first time the backend starts.

## Configuration

Everything is read from environment variables, listed in `.env.example`.

| Variable | Required | Purpose |
|---|---|---|
| `DB_PASSWORD`, `DB_ROOT_PASSWORD` | yes | MySQL passwords (Docker) |
| `JWT_SECRET` | yes | Signing key for tokens. The app will not start without a real one |
| `CORS_ALLOWED_ORIGINS` | yes | Address of the frontend |
| `FRONTEND_URL` | yes | Where the Gmail callback sends the user back |
| `HTTP_PORT` | no | Port nginx listens on, default 80 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | Google sign-in and Gmail scan |
| `GMAIL_REDIRECT_URI` | no | `https://<your-domain>/api/v1/integrations/gmail/callback` |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` | no | `groq`, `gemini`, `anthropic` or `openai`. Without a key the AI tools fall back to simple keyword logic and say so |
| `MAIL_ENABLED`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | no | SMTP settings for the reminder digest (and fallback for password reset) |
| `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM` | no | HTTPS email API (`resend` or `brevo`) for password reset codes on hosts that block SMTP |
| `RATE_LIMIT_FORGOT_IP_PER_HOUR`, `RATE_LIMIT_FORGOT_EMAIL_PER_HOUR`, `RATE_LIMIT_RESET_IP_PER_HOUR` | no | Hourly limits for password reset requests (defaults: 5, 3, 10) |
| `TRUSTED_PROXY_COUNT` | no | Number of trusted proxy hops from the right of `X-Forwarded-For` when `TRUST_PROXY=true` (default `1`) |
| `LOGIN_MAX_ATTEMPTS`, `LOGIN_IP_MAX_FAILURES`, `LOGIN_IP_LOCK_SECONDS`, `LOGIN_EMAIL_SOFT_THRESHOLD`, `LOGIN_SOFT_DELAY_MS` | no | Login throttling thresholds and soft-delay settings |

### Google sign-in and Gmail scan

Both use one OAuth client. In Google Cloud Console, enable the Gmail API, add the `gmail.readonly` scope and create a Web application client. Set the site URL as an authorized JavaScript origin and `https://<your-domain>/api/v1/integrations/gmail/callback` as the redirect URI.

### Chrome extension

Open `chrome://extensions`, turn on Developer mode and choose Load unpacked, then select the `chrome-extension` folder. Log in to the web app, then open the extension on a LinkedIn or Naukri posting.

To use it against a deployed copy, add your domain to `host_permissions` in `manifest.json`, set the API address in the popup, and set `CORS_EXTENSION_ORIGINS=chrome-extension://<extension-id>` on the server.

## Deploy

If you host the frontend on **Vercel** and the backend Docker container on **Render** (free tier, 512MB RAM) with managed MySQL:

### Vercel (Frontend — root directory `frontend`)

| Variable | Value |
|---|---|
| `VITE_API_BASE_URL` | Your Render backend URL (e.g. `https://jobtracker-api.onrender.com`; `/api/v1` is appended automatically) |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Web client ID (optional — leave empty to hide Google sign-in) |

### Render (Backend — Docker in `backend/Dockerfile`)

| Variable | Value |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` | Managed MySQL connection details |
| `DB_PARAMS` | `sslMode=REQUIRED&serverTimezone=UTC` (for cloud MySQL with SSL) |
| `JWT_SECRET` | Random secret (`openssl rand -base64 64`) |
| `AI_API_KEY` | Optional AI provider key (empty = keyword fallback) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google OAuth / Gmail credentials |
| `CORS_ALLOWED_ORIGINS` | Your Vercel frontend URL (e.g. `https://jobtracker.vercel.app`) |
| `FRONTEND_URL` | Your Vercel frontend URL (used after Gmail OAuth callback) |
| `GMAIL_REDIRECT_URI` | `https://<your-render-service>.onrender.com/api/v1/integrations/gmail/callback` |
| `TRUST_PROXY` | `true` |
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `BCRYPT_STRENGTH` | `10` (recommended on 512MB free tier; default `12`) |

- **Health check URL:** `/actuator/health`
- **CSP in `frontend/vercel.json`:** `connect-src` allows `'self'`, `https://*.onrender.com`, and `https://accounts.google.com`. If you host the backend on a custom domain or non-Render host, replace `https://*.onrender.com` with your exact API origin in `frontend/vercel.json`.
- **Cold starts:** Render's free tier spins down after inactivity, so the first request after idle may take 30–60 seconds.
- **Uploads on Render free:** Local-disk uploads (`UPLOAD_DIR`) use ephemeral container storage, so uploaded attachments and avatars are lost on Render free redeploys or restarts.

## Tests

```bash
cd backend && ./mvnw test
cd frontend && npm run lint && npm test && npm run build
```

The backend tests run against in-memory H2, so no MySQL is needed. They cover authentication, per-user data isolation, rate limiting, the AI endpoints and the Gmail logic. The workflow in `.github/workflows/ci.yml` runs all of this and builds the Docker images.

## Security notes

- Passwords are hashed with BCrypt.
- Access tokens last 15 minutes. Refresh tokens last 7 days, are stored only as hashes, and are replaced on every use. A refresh token that is used twice outside a short grace window ends all of that user's sessions.
- Every query is filtered by the logged-in user, and tests check that one user cannot read another's data.
- Login and AI endpoints are rate limited per IP: 30 and 10 requests per minute by default. Failed logins are tracked by `(email + IP)` with growing backoff (1 to 15 minutes) so an attacker on another IP cannot lock out your account. When `TRUST_PROXY=true` (behind Render/nginx), `TRUSTED_PROXY_COUNT` (default `1`) selects the entry that many hops from the right of `X-Forwarded-For` so clients cannot spoof their IP. (To verify the right hop count on Render, inspect `X-Forwarded-For` in an echo/debug endpoint or proxy log and count how many internal proxy IPs sit to the right of your real IP.)
- Uploaded files and profile avatars are validated by extension allow-list, magic bytes, random UUID filenames, and size limit (`5 MB`), with path traversal checks.
- Job links must start with `http://` or `https://`, so `javascript:` links are rejected.
- Secrets are read from the environment. Nothing sensitive is committed to the repository.
- **Token storage tradeoff:** Access and refresh tokens are stored in `localStorage` rather than `HttpOnly` cookies so the frontend and backend can run on separate origins (Vercel + Render) without cross-site cookie issues. Any XSS vulnerability could read `localStorage`; strict CSP headers in `frontend/vercel.json` and input sanitization help reduce that risk.

## Known limitations

- There is no email verification at sign-up.
- Rate limiting lives in memory, per instance. If you run several backend copies, add a limit in the proxy or move it to Redis, and set `SCHEDULING_ENABLED=false` on all but one copy so the scheduled jobs do not run twice.
- Tokens are kept in `localStorage`, which is common for single-page apps but exposes them if a cross-site scripting bug is ever found. HttpOnly cookies would be safer.
- Gmail classification is keyword matching on the subject and body, not a model, so it will miss some emails and occasionally match the wrong company.
- Uploaded files sit on local/container disk (`UPLOAD_DIR`). Back them up with the database in Docker, and note that on Render free tier they are lost on redeploys or restarts.
