# DocuSphere

DocuSphere is a shared document workspace with a separate platform administrator
dashboard and user workspace.

## Phase 1 foundation

This phase establishes:

- Django REST backend with PostgreSQL-ready configuration
- React, TypeScript, Vite, Tailwind, and TanStack Query frontend
- JWT authentication dependencies
- One shared document workspace with self-registration and a fixed platform administrator
- User document vault with browse, search, upload, download, and owner-only deletion
- Celery and Redis configuration
- OpenAPI and Swagger documentation
- Docker Compose infrastructure
- Obsidian and Champagne brand baseline

## Repository structure

```text
DOCUSPHERE/
├── backend/
│   ├── docusphere/       # Project configuration and Celery entry point
│   ├── apps/             # Identity, organizations, and documents
│   ├── config/           # Deployment and shared configuration
│   ├── tests/            # Backend integration and isolation tests
│   └── requirements.txt
├── frontend/
│   ├── src/app/          # App shell and routing
│   ├── src/features/     # Domain feature modules
│   ├── src/components/   # Reusable UI components
│   ├── src/hooks/
│   ├── src/lib/
│   └── src/types/
├── docker/
├── docs/
└── scripts/
```

## Local development

### Backend

```powershell
.\.venv\Scripts\Activate.ps1
cd backend
python manage.py migrate
python manage.py runserver
```

For local development, leave `DATABASE_URL` unset to use `backend\db.sqlite3`.
Set a strong `PLATFORM_ADMIN_PASSWORD` in `backend\.env` before bootstrapping
the admin account.

Backend URLs:

- Health: `http://localhost:8000/api/v1/health/`
- Swagger: `http://localhost:8000/api/docs/`
- Django admin: `http://localhost:8000/admin/`

Set a strong `PLATFORM_ADMIN_PASSWORD` in `backend\.env`, then run
`python manage.py bootstrap_platform_admin` from `backend`. The fixed username
defaults to `platform-admin`; set `PLATFORM_ADMIN_EMAIL` if needed. Set
`PLATFORM_WORKSPACE_NAME` to change the shared workspace name.
The password remains in the ignored environment file, never in source code.
The bootstrap command creates the one administrator and consolidates existing
workspaces while preserving their users, documents, departments, and roles.
Run it again only when you intend to synchronize or reset the admin password.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:5173`

After sign-in, `platform-admin` opens the administrator dashboard, which shows
aggregate user counts, shared document totals, storage use, and seven-day
registration, upload, and sign-in activity. Other accounts open the user
workspace, where they can see document totals and storage usage. Users can
register into the existing shared workspace; registration cannot create
workspaces or grant admin access.

### Workspace documents

Users can view their profile and workspace, browse and search shared documents,
preview PDFs and images, upload and download files, edit their own document
titles and descriptions, and delete their own uploads. Uploads are limited to
25 MB and support PDF, Office, CSV, text, and image files.

## Docker development

```powershell
Copy-Item .env.example .env
docker compose up --build
```

PostgreSQL, Redis, Django, Celery, and the frontend run together. The `.env.example`
database host is `db`, which is only valid inside Docker.
