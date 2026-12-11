import pytest
from rest_framework.test import APIClient

from apps.documents.models import Document
from apps.identity.models import User
from apps.organizations.models import Organization


@pytest.mark.django_db
def test_public_registration_creates_a_regular_user_in_the_shared_workspace(settings):
    settings.PLATFORM_WORKSPACE_NAME = 'DocuSphere Workspace'
    response = APIClient().post('/api/v1/auth/register/', {
        'first_name': 'Jamie',
        'last_name': 'Taylor',
        'username': 'public-user',
        'email': 'public@example.com',
        'password': 'Public-account-secure-passphrase-2026',
        'role': User.Role.SUPER_ADMIN,
    }, format='json')

    assert response.status_code == 201
    user = User.objects.get(username='public-user')
    organization = Organization.objects.get(slug='docusphere-workspace')
    assert user.organization_id == organization.id
    assert user.role == User.Role.EMPLOYEE
    assert response.data['user']['role'] == User.Role.EMPLOYEE
    assert response.data['access']

    reserved = APIClient().post('/api/v1/auth/register/', {
        'first_name': 'Platform',
        'last_name': 'Admin',
        'username': 'platform-admin',
        'email': 'reserved@example.com',
        'password': 'Reserved-account-secure-2026',
    }, format='json')
    assert reserved.status_code == 400


@pytest.mark.django_db
def test_login_and_me_are_authenticated():
    organization = Organization.objects.create(
        name='DocuSphere Workspace',
        slug='docusphere-workspace',
    )
    User.objects.create_user(
        username='jordan',
        email='jordan@example.com',
        password='Another-secure-passphrase-2026',
        first_name='Jordan',
        last_name='Lee',
        organization=organization,
    )
    client = APIClient()

    login = client.post('/api/v1/auth/login/', {
        'username': 'jordan',
        'password': 'Another-secure-passphrase-2026',
    }, format='json')
    assert login.status_code == 200
    assert 'documents.upload' in login.data['user']['document_permissions']

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
    me = client.get('/api/v1/auth/me/')
    assert me.status_code == 200
    assert me.data['username'] == 'jordan'


@pytest.mark.django_db
def test_workspace_overview_returns_real_workspace_counts():
    organization = Organization.objects.create(
        name='DocuSphere Workspace',
        slug='docusphere-workspace',
    )
    user = User.objects.create_user(
        username='morgan',
        email='morgan@example.com',
        password='Apex-secure-passphrase-2026',
        organization=organization,
    )
    second_user = User.objects.create_user(
        username='another-member',
        email='another@example.com',
        password='Another-member-secure-2026',
        organization=organization,
    )
    Document.objects.create(
        organization=organization,
        uploaded_by=second_user,
        title='Team handbook',
        original_filename='team-handbook.pdf',
        file_size=4096,
        file='documents/team-handbook.pdf',
    )
    client = APIClient()
    client.force_authenticate(user)

    response = client.get('/api/v1/analytics/workspace/')

    assert response.status_code == 200
    assert response.data['organization'] == 'DocuSphere Workspace'
    assert response.data['users'] == 2
    assert response.data['departments'] == 0
    assert response.data['documents'] == 1
    assert response.data['storage_used_bytes'] == 4096
