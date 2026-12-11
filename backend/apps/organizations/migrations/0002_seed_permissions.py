from django.db import migrations


PERMISSIONS = [
    ('documents.view', 'View documents in the organization'),
    ('documents.upload', 'Upload documents to the organization'),
    ('documents.edit', 'Edit document details and metadata'),
    ('documents.download', 'Download document files'),
    ('documents.share', 'Share documents with authorized members'),
    ('documents.delete', 'Delete or archive documents'),
    ('documents.restore', 'Restore archived documents and versions'),
    ('folders.manage', 'Create and organize document folders'),
    ('approvals.view', 'View approval requests and history'),
    ('approvals.review', 'Approve or reject assigned requests'),
    ('workflows.manage', 'Create and configure approval workflows'),
    ('comments.manage', 'Add and manage document comments'),
    ('users.manage', 'Manage organization user accounts'),
    ('departments.manage', 'Manage organization departments'),
    ('roles.manage', 'Manage custom roles and permissions'),
    ('organization.manage', 'Manage organization settings'),
    ('audit.view', 'View organization audit events'),
    ('reports.view', 'View organization analytics and reports'),
]


def create_permissions(apps, schema_editor):
    Permission = apps.get_model('organizations', 'Permission')
    Permission.objects.bulk_create([
        Permission(code=code, description=description)
        for code, description in PERMISSIONS
    ])


def remove_permissions(apps, schema_editor):
    Permission = apps.get_model('organizations', 'Permission')
    Permission.objects.filter(code__in=[code for code, _ in PERMISSIONS]).delete()


class Migration(migrations.Migration):
    dependencies = [
        ('organizations', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(create_permissions, remove_permissions),
    ]
