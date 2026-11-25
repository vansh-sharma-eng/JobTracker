# JobTracker

JobTracker is a web app for keeping track of job applications. Applications live on a Kanban board, a dashboard shows where things stand, and each application can carry notes, tags, attachments and a follow-up date. There are also a few optional helpers: AI tools for resumes and cover letters, a Gmail scan that moves applications forward when a reply arrives, and a small Chrome extension for saving postings from LinkedIn and Naukri.

## Features

- Kanban board with drag and drop, plus a list view with search, filters, sorting and pagination
- Dashboard and analytics: totals, success rate, applications over time, breakdown by source and location type
- Per-application notes, tags, file attachments and a status timeline
- Follow-up reminders, with a daily email digest if SMTP is configured, and calendar links for interviews
- CSV export of all applications
- Sign in with email and password, or with Google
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
| `MAIL_ENABLED`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | no | SMTP settings for the reminder digest |

### Google sign-in and Gmail scan

Both use one OAuth client. In Google Cloud Console, enable the Gmail API, add the `gmail.readonly` scope and create a Web application client. Set the site URL as an authorized JavaScript origin and `https://<your-domain>/api/v1/integrations/gmail/callback` as the redirect URI.

### Chrome extension

Open `chrome://extensions`, turn on Developer mode and choose Load unpacked, then select the `chrome-extension` folder. Log in to the web app, then open the extension on a LinkedIn or Naukri posting.

To use it against a deployed copy, add your domain to `host_permissions` in `manifest.json`, set the API address in the popup, and set `CORS_EXTENSION_ORIGINS=chrome-extension://<extension-id>` on the server.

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
- Login and AI endpoints are rate limited per IP: 30 and 10 requests per minute by default.
- Job links must start with `http://` or `https://`, so `javascript:` links are rejected.
- Secrets are read from the environment. Nothing sensitive is committed to the repository.

## Known limitations

- There is no password reset and no email verification.
- Rate limiting lives in memory, per instance. If you run several backend copies, add a limit in the proxy or move it to Redis, and set `SCHEDULING_ENABLED=false` on all but one copy so the scheduled jobs do not run twice.
- Tokens are kept in `localStorage`, which is common for single-page apps but exposes them if a cross-site scripting bug is ever found. HttpOnly cookies would be safer.
- Gmail classification is keyword matching on the subject and body, not a model, so it will miss some emails and occasionally match the wrong company.
- Uploaded files sit on a Docker volume. Back it up together with the database.

## License

MIT
