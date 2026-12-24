# Portfolio

A portfolio site where each project is a case study: description, tech stack, workflow diagrams,
screenshots, use cases, technical decisions, challenges and known limits. Everything is edited in
the browser at `/admin`.

- **Backend:** Go, Gin, PostgreSQL (pgx, handwritten SQL)
- **Frontend:** React, TypeScript, Tailwind CSS, Vite

## Run it

You need Docker.

```bash
make env   # writes .env with random secrets and prints your editor password
make up    # builds and starts the site and its database
```

Open <http://localhost:8080>, and <http://localhost:8080/admin> to edit. `make down` stops it; the
content stays in Docker volumes.

### Test content

```bash
make demo         # adds test_project_1 to test_project_15, test messages and test contact details
make demo-remove  # removes them again
```

Both work while the site is running; refresh the page to see the change. Your own projects,
messages and profile text are left alone. A test project that you rename counts as yours and is
kept. Remove the test content before going public.

## Develop

You also need Go 1.25+ and Node 22+. Run each in its own terminal:

```bash
make db    # database only, on 127.0.0.1:5434
make api   # Go API on :8080
make web   # Vite on http://localhost:5173, with live reload
make test  # Go tests against a separate portfolio_test database, plus type checks
```

If the full site is running, stop it with `make down` first: it also uses port 8080.

## Where things are

| Path | What it is |
| --- | --- |
| `backend/migrations/` | Schema. Add `002_….sql` for changes; new files run at startup |
| `backend/seed/` | Starter content, loaded only when the database is empty |
| `backend/internal/store/` | Models, validation and SQL; `demo.go` is the test content |
| `backend/internal/api/` | Routes, sign-in, uploads, rate limits, page serving |
| `frontend/src/pages/` | Home and case study |
| `frontend/src/components/` | Diagram, gallery, stretching name, contact form |
| `frontend/src/admin/` | The editor |

Once the site has started, change content in the editor. Editing the seed files has no effect on
an existing database.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /api/profile`, `/api/projects`, `/api/projects/:slug`, `/api/toolbox` | Public content |
| `POST /api/messages` | Contact form, 5 per hour for each address |
| `POST /api/admin/login`, `/api/admin/logout` | Session cookie |
| `/api/admin/projects[/:id]`, `/profile`, `/messages[/:id]`, `/uploads` | Editor, signed in only |

## Before going public

- Set `SITE_URL` to the `https://` address. It is used in link previews and turns on Secure cookies.
- Put a reverse proxy with HTTPS in front, and set `TRUSTED_PROXIES` to its address. Otherwise all
  visitors share one rate limit.
- Back up both Docker volumes: `db` (content) and `uploads` (images).
