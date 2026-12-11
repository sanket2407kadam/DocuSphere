import pytest
from rest_framework.test import APIClient

from apps.identity.models import User
from apps.organizations.models import Organization


@pytest.mark.django_db
def test_user_management_endpoints_are_removed():
    organization = Organization.objects.create(
        name='DocuSphere Workspace',
        slug='docusphere-workspace',
    )
    admin = User.objects.create_superuser(
        username='platform-admin',
        email='admin@example.com',
        password='Workspace-admin-secure-2026',
    )
    admin.organization = organization
    admin.save(update_fields=['organization'])
    client = APIClient()
    client.force_authenticate(admin)

    for path in ('users', 'roles', 'permissions', 'departments'):
        assert client.get(f'/api/v1/{path}/').status_code == 404
