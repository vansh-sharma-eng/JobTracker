# JobTracker backend

REST API for JobTracker, written with Spring Boot 3.3 on Java 17 and backed by MySQL 8. See the [root README](../README.md) for how to run the whole project.

## Stack

- Spring Boot, Spring Security, Spring Data JPA
- MySQL 8 with Flyway migrations
- JWT through jjwt 0.12
- springdoc-openapi for the API docs
- JUnit 5, MockMvc and H2 for tests

## Package layout

```
com.jobtracker
  config/       security chain, CORS, rate limiting, OpenAPI
  controller/   REST endpoints
  dto/          request and response objects
  entity/       JPA entities
  exception/    custom exceptions and the global error handler
  repository/   Spring Data repositories
  security/     JWT service and request filter
  service/      business logic, AI client, Gmail client
  util/         query specifications for job filters
```

## Running

You need a MySQL 8 database and a profile that provides a JWT secret. For local work:

```bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev,local
```

`dev` supplies a throwaway JWT secret and relaxed CORS for the extension. `local` is an optional `application-local.yml` of your own, kept out of Git, for the database password and API keys. The root README shows what goes in it.

Without the `dev` profile the app refuses to start unless `JWT_SECRET` is set to a real value. Set `SPRING_PROFILES_ACTIVE=prod` on a server to switch off the Swagger UI, stack traces and verbose logging.

Swagger UI is at `http://localhost:8080/swagger-ui.html` outside production.

## Database

Flyway runs the files in `src/main/resources/db/migration` on startup, and Hibernate only validates the schema (`ddl-auto: validate`). Change the schema by adding a new `V<n>__name.sql` file. Never edit one that has already run.

| Migration | Adds |
|---|---|
| V1 | Users, applications, tags, attachments, status history, refresh tokens |
| V2 | Gmail connections and processed messages |
| V3 | Refresh token revocation time and a unique index on the token hash |
| V4, V5 | Tables for password reset and email verification. No code uses them right now |

## Configuration

Settings are read from `application.yml` and can be overridden with environment variables. The full list is in `.env.example`. The ones you will touch most:

| Property | Environment variable | Default |
|---|---|---|
| `app.jwt.secret` | `JWT_SECRET` | none, required |
| `app.cors.allowed-origins` | `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` |
| `app.ai.provider` | `AI_PROVIDER` | `groq` |
| `app.ai.api-key` | `AI_API_KEY` | empty, uses the fallback |
| `app.rate-limit.max-requests` | `RATE_LIMIT_AUTH_PER_MIN` | 30 |
| `app.rate-limit.ai-max-requests` | `RATE_LIMIT_AI_PER_MIN` | 10 |
| `app.uploads.dir` | `UPLOAD_DIR` | `./uploads` |

## API

All paths start with `/api/v1`. Everything except the entries marked public needs an `Authorization: Bearer <access token>` header.

### Auth (public)

| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Create an account and return tokens |
| POST | `/auth/login` | Log in and return tokens |
| POST | `/auth/google` | Log in with a Google ID token, creating the account if needed |
| POST | `/auth/refresh` | Swap a refresh token for a new token pair |
| POST | `/auth/logout` | End the session named by the refresh token in the body. With no body, a logged-in caller ends every session |

### Jobs

| Method | Path | Description |
|---|---|---|
| POST | `/jobs` | Create an application |
| GET | `/jobs` | List with `search`, `status`, `locationType`, `tag`, `from`, `to`, `page`, `size`, `sort` |
| GET | `/jobs/{id}` | Get one application |
| PUT | `/jobs/{id}` | Update an application |
| PATCH | `/jobs/{id}/status` | Change only the status, which also records history |
| DELETE | `/jobs/{id}` | Delete an application |
| GET | `/jobs/stats` | Dashboard numbers |
| GET | `/jobs/follow-ups` | Applications with a follow-up due within 7 days |

### Tags, attachments, analytics, export

| Method | Path | Description |
|---|---|---|
| GET, POST | `/tags` | List or create tags |
| PUT, DELETE | `/tags/{id}` | Rename or delete a tag |
| POST, GET | `/jobs/{jobId}/attachments` | Upload (multipart) or list attachments |
| GET | `/jobs/{jobId}/attachments/{id}/download` | Download a file |
| DELETE | `/jobs/{jobId}/attachments/{id}` | Delete a file |
| GET | `/analytics?daysBack=90` | Aggregated statistics |
| GET | `/export/csv` | All applications as CSV |

### Reminders

| Method | Path | Description |
|---|---|---|
| GET | `/reminders` | Upcoming reminders |
| GET | `/reminders/jobs/{jobId}/calendar-link` | Link that adds the follow-up to a calendar |
| GET | `/reminders/jobs/{jobId}/calendar.ics` | The same follow-up as an `.ics` file |

### AI

| Method | Path | Description |
|---|---|---|
| POST | `/ai/match-resume` | Score a resume against a job description |
| POST | `/ai/generate-cover-letter` | Draft a cover letter |
| POST | `/ai/interview-questions` | Likely interview questions with answer hints |
| POST | `/ai/extract-job` | Turn pasted posting text into application fields |

These return a result even without an API key. In that case a simpler built-in routine answers and the response says so.

### Gmail

| Method | Path | Description |
|---|---|---|
| GET | `/integrations/gmail/status` | Connection state |
| GET | `/integrations/gmail/auth-url` | Start the Google consent flow |
| GET | `/integrations/gmail/callback` | OAuth redirect target (public) |
| POST | `/integrations/gmail/scan` | Scan recent mail and update applications |
| POST | `/integrations/gmail/simulate` | Run the email classifier on text you supply |
| POST | `/integrations/gmail/disconnect` | Remove the stored connection |

## Tests

```bash
./mvnw test
```

Tests start the whole application against in-memory H2 using `src/test/resources/application.yml`, so no database server is needed. They exercise the endpoints through MockMvc and cover login and token rotation, user isolation, validation, rate limits, the AI endpoints and the Gmail logic.

## Production checklist

- Set a long random `JWT_SECRET` (`openssl rand -base64 64`).
- Set `CORS_ALLOWED_ORIGINS` to your real frontend address.
- Use `SPRING_PROFILES_ACTIVE=prod`.
- Keep uploads on a persistent volume, or replace `FileStorageService` with object storage.
- If you run more than one instance, set `SCHEDULING_ENABLED=false` on all but one and move rate limiting out of memory.
- Pass passwords and API keys as environment variables. Never write them into `application.yml`.