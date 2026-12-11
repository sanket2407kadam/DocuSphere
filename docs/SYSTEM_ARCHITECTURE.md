# DocuSphere System Architecture

## Architectural style

DocuSphere begins as a modular monolith. Django domain modules share infrastructure
but remain separated by explicit application boundaries:

- organizations
- identity
- departments
- documents
- folders
- versions
- approvals
- sharing
- notifications
- audit
- analytics
- reports

Domain modules communicate through service functions and documented events rather than
directly manipulating unrelated models. This keeps modules independently extractable.

## Layering

1. API layer: Django REST serializers, views, permissions, and filtering.
2. Domain layer: Django models and module services.
3. Infrastructure: PostgreSQL, private object storage, Redis, and Celery.
4. Presentation: React feature modules consuming versioned REST APIs.

## Data isolation

Every tenant-owned resource will carry an organization foreign key. Querysets and
service methods must use organization-scoped filtering. Permission checks must run
independently of frontend state.

## Request flows

- Synchronous reads and mutations: React -> DRF -> PostgreSQL
- Asynchronous work: DRF/Celery -> Redis -> Celery worker
- Private files: Django -> private local/S3-compatible storage with signed or
  server-authorized downloads
