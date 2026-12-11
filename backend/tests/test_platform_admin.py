from io import StringIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APIClient

from apps.documents.models import Document
from apps.identity.models import LoginActivity, User
from apps.organizations.models import Department, Organization, Permission, Role


@pytest.mark.django_db
def test_platform_admin_dashboard_shows_aggregate_user_and_document_insights():
    organization = Organization.objects.create(
        name='DocuSphere Workspace',
        slug='docusphere-workspace',
    )
    platform_admin = User.objects.create_superuser(
        username='platform-admin',
        email='admin@example.com',
        password='Platform-admin-secure-passphrase-2026',
    )
    platform_admin.organization = organization
    platform_admin.save(update_fields=['organization'])
    active_user = User.objects.create_user(
        username='active-user',
        email='active@example.com',
        password='Active-user-secure-2026',
        organization=organization,
    )
    User.objects.create_user(
        username='inactive-user',
        email='inactive@example.com',
        password='Inactive-user-secure-2026',
        organization=organization,
        is_active=False,
    )
    Document.objects.create(
        organization=organization,
        uploaded_by=active_user,
        title='Workspace guide',
        original_filename='workspace-guide.pdf',
        file_size=2048,
        file='documents/workspace-guide.pdf',
    )
    LoginActivity.objects.create(user=active_user)
    client = APIClient()
    client.force_authenticate(platform_admin)

    overview = client.get('/api/v1/analytics/platform/')
    assert overview.status_code == 200
    assert overview.data['users'] == 2
    assert overview.data['active_users'] == 1
    assert overview.data['documents'] == 1
    assert overview.data['storage_used_bytes'] == 2048
    assert overview.data['new_users_7d'] == 2
    assert overview.data['uploads_7d'] == 1
    assert overview.data['sign_ins_7d'] == 1
    assert len(overview.data['activity']) == 7
    today = timezone.localdate().isoformat()
    today_activity = next(day for day in overview.data['activity'] if day['date'] == today)
    assert today_activity == {
        'date': today,
        'new_users': 2,
        'uploads': 1,
        'sign_ins': 1,
    }
    assert client.get('/api/v1/users/').status_code == 404
    assert client.get('/api/v1/roles/').status_code == 404
    assert client.get('/api/v1/permissions/').status_code == 404
    assert client.get('/api/v1/organizations/').status_code == 404
    assert client.get('/api/v1/platform/organizations/').status_code == 404


@pytest.mark.django_db
def test_regular_user_cannot_access_admin_tools():
    organization = Organization.objects.create(
        name='DocuSphere Workspace',
        slug='docusphere-workspace',
    )
    employee = User.objects.create_user(
        username='workspace-user',
        email='user@example.com',
        password='Workspace-user-secure-2026',
        organization=organization,
    )
    client = APIClient()
    client.force_authenticate(employee)

    assert client.get('/api/v1/analytics/platform/').status_code == 403
    assert client.get('/api/v1/users/').status_code == 404
    assert client.get('/api/v1/roles/').status_code == 404


@pytest.mark.django_db
def test_platform_has_only_one_platform_administrator():
    platform_admin = User.objects.create_superuser(
        username='primary-platform-admin',
        email='primary-admin@example.com',
        password='Primary-platform-admin-secure-2026',
    )
    assert platform_admin.role == User.Role.SUPER_ADMIN

    with pytest.raises(IntegrityError):
        with transaction.atomic():
            User.objects.create_superuser(
                username='second-platform-admin',
                email='second-admin@example.com',
                password='Second-platform-admin-secure-2026',
            )


@pytest.mark.django_db
def test_bootstrap_consolidates_workspaces_and_preserves_data(
    monkeypatch,
    settings,
    tmp_path,
):
    settings.MEDIA_ROOT = tmp_path
    first = Organization.objects.create(name='First Company', slug='first-company')
    second = Organization.objects.create(name='Second Company', slug='second-company')
    first_department = Department.objects.create(
        organization=first,
        name='Operations',
        code='OPS',
    )
    second_department = Department.objects.create(
        organization=second,
        name='Operations',
        code='OPS',
    )
    permission = Permission.objects.get(code='documents.view')
    first_role = Role.objects.create(organization=first, name='Read only')
    first_role.permissions.add(permission)
    second_role = Role.objects.create(organization=second, name='Read only')
    second_role.permissions.add(permission)
    first_user = User.objects.create_user(
        username='first-admin',
        email='first@example.com',
        password='First-user-secure-2026',
        organization=first,
        role=User.Role.ORGANIZATION_ADMIN,
        custom_role=first_role,
    )
    second_user = User.objects.create_user(
        username='second-admin',
        email='second@example.com',
        password='Second-user-secure-2026',
        organization=second,
        role=User.Role.ORGANIZATION_ADMIN,
        custom_role=second_role,
    )
    documents = [
        Document.objects.create(
            organization=organization,
            uploaded_by=user,
            title=f'Document {index}',
            original_filename=f'document-{index}.txt',
            file_size=4,
            file=SimpleUploadedFile(f'document-{index}.txt', b'data'),
        )
        for index, (organization, user) in enumerate(
            ((first, first_user), (second, second_user)),
            start=1,
        )
    ]

    monkeypatch.setenv('PLATFORM_ADMIN_USERNAME', 'platform-admin')
    monkeypatch.setenv('PLATFORM_ADMIN_EMAIL', 'admin@example.com')
    monkeypatch.setenv('PLATFORM_ADMIN_PASSWORD', 'BlueOrbit!DocumentVault2026')
    monkeypatch.setenv('PLATFORM_WORKSPACE_NAME', 'DocuSphere Workspace')
    call_command('bootstrap_platform_admin', stdout=StringIO())

    for item in (first_user, second_user, first_department, second_department, first_role, second_role):
        item.refresh_from_db()
    for document in documents:
        document.refresh_from_db()

    assert Organization.objects.count() == 1
    workspace = Organization.objects.get(slug='docusphere-workspace')
    admin = User.objects.get(username='platform-admin')
    assert admin.organization_id == workspace.id
    assert admin.is_superuser
    assert admin.check_password('BlueOrbit!DocumentVault2026')
    assert first_user.organization_id == workspace.id
    assert second_user.organization_id == workspace.id
    assert first_user.role == User.Role.EMPLOYEE
    assert second_user.role == User.Role.EMPLOYEE
    assert first_user.custom_role_id == first_role.id
    assert second_user.custom_role_id == second_role.id
    assert first_role.organization_id == workspace.id
    assert second_role.organization_id == workspace.id
    assert first_department.organization_id == workspace.id
    assert second_department.organization_id == workspace.id
    assert first_department.code != second_department.code
    assert first_role.name != second_role.name
    assert Document.objects.filter(organization=workspace).count() == 2
    assert all(document.file.storage.exists(document.file.name) for document in documents)

    monkeypatch.setenv('PLATFORM_ADMIN_PASSWORD', 'Replaced!DocumentVault2027')
    call_command('bootstrap_platform_admin', stdout=StringIO())
    admin.refresh_from_db()
    assert admin.check_password('Replaced!DocumentVault2027')
    assert Organization.objects.count() == 1
