from django.db import migrations
from django.db.models import Q


def normalize_platform_admin_role(apps, schema_editor):
    User = apps.get_model('identity', 'User')
    if User.objects.filter(Q(role='super_admin') | Q(is_superuser=True)).count() > 1:
        raise RuntimeError(
            'Only one platform administrator is allowed. Resolve existing '
            'platform administrator accounts before applying this migration.',
        )
    User.objects.filter(is_superuser=True).update(role='super_admin')


class Migration(migrations.Migration):

    dependencies = [
        ('identity', '0003_user_unique_platform_admin_role'),
    ]

    operations = [
        migrations.RunPython(
            normalize_platform_admin_role,
            migrations.RunPython.noop,
        ),
    ]
