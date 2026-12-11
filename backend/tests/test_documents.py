import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.identity.models import User
from apps.organizations.models import Organization, Permission, Role


def create_workspace(client, name='DocuSphere Workspace', slug='workspace'):
    organization = Organization.objects.create(name=name, slug=slug)
    admin = User.objects.create_superuser(
        username=f'admin-{slug}',
        email=f'admin-{slug}@example.com',
        password='Workspace-admin-secure-2026',
    )
    admin.organization = organization
    admin.save(update_fields=['organization'])
    client.force_authenticate(admin)
    return organization


@pytest.mark.django_db
def test_employee_uploads_edits_previews_and_downloads_workspace_documents(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    admin_client = APIClient()
    organization = create_workspace(admin_client, 'Orchid Operations', 'orchid')
    employee = User.objects.create_user(
        username='orchid-employee',
        email='orchid-employee@example.com',
        password='Orchid-employee-secure-2026',
        organization=organization,
        role=User.Role.EMPLOYEE,
    )
    employee_client = APIClient()
    employee_client.force_authenticate(employee)

    upload = employee_client.post('/api/v1/documents/', {
        'title': 'Quarterly report',
        'description': 'Q4 operating report',
        'file': SimpleUploadedFile('quarterly-report.pdf', b'%PDF-report'),
    }, format='multipart')
    assert upload.status_code == 201
    assert upload.data['original_filename'] == 'quarterly-report.pdf'
    assert upload.data['uploaded_by_name'] == 'orchid-employee'

    listed = admin_client.get('/api/v1/documents/', {'search': 'quarterly'})
    assert listed.status_code == 200
    assert listed.data['count'] == 1
    assert listed.data['results'][0]['title'] == 'Quarterly report'

    downloaded = admin_client.get(
        f"/api/v1/documents/{upload.data['id']}/download/",
    )
    assert downloaded.status_code == 200
    assert b''.join(downloaded.streaming_content) == b'%PDF-report'
    assert downloaded['Content-Disposition'].endswith(
        'filename="quarterly-report.pdf"',
    )

    updated = employee_client.patch(
        f"/api/v1/documents/{upload.data['id']}/",
        {'title': 'Updated quarterly report', 'description': 'Reviewed Q4 report'},
        format='json',
    )
    assert updated.status_code == 200
    assert updated.data['title'] == 'Updated quarterly report'

    preview = employee_client.get(
        f"/api/v1/documents/{upload.data['id']}/preview/",
    )
    assert preview.status_code == 200
    assert preview['Content-Type'] == 'application/pdf'
    preview.close()

@pytest.mark.django_db
def test_documents_are_workspace_isolated_and_only_owner_can_delete_or_edit(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    owner_client = APIClient()
    organization = create_workspace(owner_client, 'Orchid Operations', 'orchid')
    owner = User.objects.create_user(
        username='orchid-owner',
        email='orchid-owner@example.com',
        password='Orchid-owner-secure-2026',
        organization=organization,
        role=User.Role.EMPLOYEE,
    )
    owner_client.force_authenticate(owner)
    upload = owner_client.post('/api/v1/documents/', {
        'title': 'Team handbook',
        'file': SimpleUploadedFile('handbook.txt', b'handbook'),
    }, format='multipart')
    assert upload.status_code == 201

    colleague = User.objects.create_user(
        username='orchid-colleague',
        email='orchid-colleague@example.com',
        password='Orchid-colleague-secure-2026',
        organization=organization,
        role=User.Role.EMPLOYEE,
    )
    colleague_client = APIClient()
    colleague_client.force_authenticate(colleague)
    assert colleague_client.delete(
        f"/api/v1/documents/{upload.data['id']}/",
    ).status_code == 403
    assert colleague_client.patch(
        f"/api/v1/documents/{upload.data['id']}/",
        {'title': 'Unauthorized edit'},
        format='json',
    ).status_code == 403

    other_organization = Organization.objects.create(
        name='Cedar Research',
        slug='cedar',
    )
    other_user = User.objects.create_user(
        username='cedar-user',
        email='cedar-user@example.com',
        password='Cedar-user-secure-2026',
        organization=other_organization,
    )
    other_client = APIClient()
    other_client.force_authenticate(other_user)
    assert other_client.get('/api/v1/documents/').data['count'] == 0
    assert other_client.get(
        f"/api/v1/documents/{upload.data['id']}/download/",
    ).status_code == 404
    assert owner_client.delete(
        f"/api/v1/documents/{upload.data['id']}/",
    ).status_code == 204
    assert other_client.delete(
        f"/api/v1/documents/{upload.data['id']}/",
    ).status_code == 404


@pytest.mark.django_db
def test_document_upload_rejects_unsupported_and_oversized_files(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    client = APIClient()
    create_workspace(client, 'Orchid Operations', 'orchid')

    unsupported = client.post('/api/v1/documents/', {
        'title': 'Executable',
        'file': SimpleUploadedFile('program.exe', b'not allowed'),
    }, format='multipart')
    assert unsupported.status_code == 400
    assert 'file' in unsupported.data

    oversized = client.post('/api/v1/documents/', {
        'title': 'Large document',
        'file': SimpleUploadedFile('large.txt', b'x' * (25 * 1024 * 1024 + 1)),
    }, format='multipart')
    assert oversized.status_code == 400
    assert 'file' in oversized.data


@pytest.mark.django_db
def test_custom_role_permissions_are_enforced_for_documents(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    admin_client = APIClient()
    organization = create_workspace(admin_client)
    owner = User.objects.create_user(
        username='document-owner',
        email='owner@example.com',
        password='Document-owner-secure-2026',
        organization=organization,
    )
    owner_client = APIClient()
    owner_client.force_authenticate(owner)
    upload = owner_client.post('/api/v1/documents/', {
        'title': 'Shared policy',
        'file': SimpleUploadedFile('policy.pdf', b'%PDF-policy'),
    }, format='multipart')
    assert upload.status_code == 201

    view_permission = Permission.objects.get(code='documents.view')
    viewer_role = Role.objects.create(organization=organization, name='Read only')
    viewer_role.permissions.add(view_permission)
    viewer = User.objects.create_user(
        username='read-only-user',
        email='viewer@example.com',
        password='Read-only-user-secure-2026',
        organization=organization,
        custom_role=viewer_role,
    )
    viewer_client = APIClient()
    viewer_client.force_authenticate(viewer)

    assert viewer_client.get('/api/v1/documents/').data['count'] == 1
    preview = viewer_client.get(
        f"/api/v1/documents/{upload.data['id']}/preview/",
    )
    assert preview.status_code == 200
    preview.close()
    assert viewer_client.get(
        f"/api/v1/documents/{upload.data['id']}/download/",
    ).status_code == 403
    assert viewer_client.post('/api/v1/documents/', {
        'title': 'Blocked upload',
        'file': SimpleUploadedFile('blocked.txt', b'blocked'),
    }, format='multipart').status_code == 403
    assert viewer_client.delete(
        f"/api/v1/documents/{upload.data['id']}/",
    ).status_code == 403
