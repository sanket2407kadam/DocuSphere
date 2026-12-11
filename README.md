# DocuSphere

**DocuSphere** is an enterprise-style shared document management platform designed to provide a centralized workspace for document storage, collaboration, and administration.

It includes a dedicated **Platform Administrator Dashboard** and a separate **User Workspace**, with role-based access and document ownership controls.

## Key Features

### Authentication & Workspace
- JWT-based authentication.
- User self-registration and sign-in.
- One shared workspace for all registered users.
- Fixed platform administrator account.
- Role-based access control.
- Users cannot create workspaces or grant themselves administrator access.

### Platform Administrator Dashboard
- Aggregate user statistics.
- Shared document totals.
- Workspace storage usage.
- Seven-day registration activity.
- Seven-day document upload activity.
- Seven-day sign-in activity.

### Document Management
- Browse and search shared documents.
- Upload and download documents.
- Preview PDF and image files.
- Edit personal document titles and descriptions.
- Delete only documents uploaded by the signed-in user.
- Maximum upload size: 25 MB.
- Supports PDF, Office, CSV, text, and image files.

## Technology Stack

| Layer | Technologies |
|---|---|
| Backend | Python, Django, Django REST Framework |
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| Data Fetching | TanStack Query |
| Database | SQLite (local), PostgreSQL-ready |
| Authentication | JWT |
| Background Tasks | Celery |
| Message Broker | Redis |
| API Documentation | OpenAPI, Swagger |
| Infrastructure | Docker, Docker Compose |

## Project Structure

```text
DOCUSPHERE/
│
├── backend/
│   ├── docusphere/       # Project configuration and Celery entry point
│   ├── apps/             # Identity, organizations, and documents
│   ├── config/           # Deployment and shared configuration
│   ├── tests/            # Backend integration and isolation tests
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── app/          # App shell and routing
│   │   ├── features/     # Domain feature modules
│   │   ├── components/   # Reusable UI components
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── types/
│   └── package.json
│
├── docker/
├── docs/
├── scripts/
├── docker-compose.yml
├── .env.example
└── README.md
```

## Getting Started

### Prerequisites

Install the following before running the project:

- Python
- Node.js and npm
- Git
- Docker Desktop (for Docker development)

### 1. Clone the Repository

```bash
git clone https://github.com/sanket2407kadam/DocuSphere.git
cd DocuSphere
```

### 2. Backend Setup

From the project root, create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Navigate to the backend:

```powershell
cd backend
```

Install dependencies:

```powershell
pip install -r requirements.txt
```

Run database migrations:

```powershell
python manage.py migrate
```

Configure the platform administrator password in `backend/.env` before creating the administrator account.

```env
PLATFORM_ADMIN_PASSWORD=your_strong_password
PLATFORM_ADMIN_EMAIL=admin@example.com
PLATFORM_WORKSPACE_NAME=DocuSphere Workspace
```

Bootstrap the platform administrator:

```powershell
python manage.py bootstrap_platform_admin
```

Start the backend:

```powershell
python manage.py runserver
```

### 3. Frontend Setup

Open another terminal from the project root:

```powershell
cd frontend
npm install
npm run dev
```

The frontend will be available at:

`http://localhost:5173`

## Backend URLs

| Service | URL |
|---|---|
| Backend API | `http://localhost:8000/api/v1/` |
| Health Check | `http://localhost:8000/api/v1/health/` |
| Swagger Documentation | `http://localhost:8000/api/docs/` |
| Django Admin | `http://localhost:8000/admin/` |
| Frontend | `http://localhost:5173` |

## Docker Development

DocuSphere also supports running its development infrastructure through Docker Compose.

Create the environment file:

```powershell
Copy-Item .env.example .env
```

Start the services:

```powershell
docker compose up --build
```

The Docker environment includes:

- PostgreSQL
- Redis
- Django backend
- Celery worker
- React frontend

**Important:** The database hostname `db` in `.env.example` is intended for Docker networking. For local development outside Docker, leave `DATABASE_URL` unset to use `backend/db.sqlite3`.

## Security & Access Control

- Administrator access is restricted to the fixed platform administrator account.
- Users cannot grant themselves administrator permissions.
- Users can delete only their own uploaded documents.
- Administrator credentials are configured through environment variables.
- Environment files containing real credentials should never be committed to GitHub.

## Project Phase

**Phase 1 – Foundation**

The first phase establishes the core document workspace, authentication, administrator dashboard, user document vault, API documentation, and Docker-based development infrastructure.

Future enhancements can extend the platform with additional enterprise document management capabilities.

---

**Developed by Sanket Kadam**

GitHub: https://github.com/sanket2407kadam
