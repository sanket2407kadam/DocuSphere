import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils.text import slugify

from apps.documents.models import Document
from apps.identity.models import User
from apps.organizations.models import Department, Organization, Role


class Command(BaseCommand):
    help = 'Create or update the single platform administrator from environment settings.'

    def handle(self, *args, **options):
        username = (
            os.environ.get('PLATFORM_ADMIN_USERNAME') or 'platform-admin'
        ).strip()
        email = (
            os.environ.get('PLATFORM_ADMIN_EMAIL') or 'admin@example.com'
        ).strip().lower()
        password = os.environ.get('PLATFORM_ADMIN_PASSWORD', '')
        workspace_name = os.environ.get(
            'PLATFORM_WORKSPACE_NAME',
            'DocuSphere Workspace',
        ).strip()
        workspace_slug = slugify(workspace_name)
        if not username or not email:
            raise CommandError('The platform administrator username and email are required.')
        if not password:
            raise CommandError('Set PLATFORM_ADMIN_PASSWORD before running this command.')
        if not workspace_slug:
            raise CommandError('PLATFORM_WORKSPACE_NAME must contain letters or numbers.')

        candidate = User(username=username, email=email)
        try:
            validate_password(password, user=candidate)
        except ValidationError as error:
            details = ' '.join(error.messages)
            raise CommandError(
                f'The configured platform admin password is invalid: {details}',
            ) from error

        try:
            with transaction.atomic():
                admins = User.objects.filter(
                    Q(role=User.Role.SUPER_ADMIN) | Q(is_superuser=True),
                )
                if admins.count() > 1:
                    raise CommandError(
                        'Multiple platform administrators exist; resolve them before '
                        'running this command.',
                    )

                admin = admins.first()
                if admin:
                    if admin.username != username:
                        raise CommandError(
                            'A different platform administrator already exists. '
                            'This command will not replace that account.',
                        )
                elif User.objects.filter(username__iexact=username).exists():
                    raise CommandError(
                        'That username is already assigned to a non-platform account.',
                    )

                workspace, _ = Organization.objects.get_or_create(
                    slug=workspace_slug,
                    defaults={'name': workspace_name},
                )
                self._consolidate_workspaces(workspace)
                legacy_admins = User.objects.filter(role=User.Role.ORGANIZATION_ADMIN)
                if admin:
                    legacy_admins = legacy_admins.exclude(pk=admin.pk)
                legacy_admins.update(role=User.Role.EMPLOYEE)

                if admin:
                    admin.email = email
                    admin.organization = workspace
                    admin.is_staff = True
                    admin.is_superuser = True
                    admin.role = User.Role.SUPER_ADMIN
                    admin.set_password(password)
                    admin.save(update_fields=[
                        'email', 'organization', 'is_staff', 'is_superuser',
                        'role', 'password',
                    ])
                    action = 'Updated'
                else:
                    admin = User.objects.create_superuser(
                        username=username,
                        email=email,
                        password=password,
                    )
                    admin.organization = workspace
                    admin.save(update_fields=['organization'])
                    action = 'Created'
        except IntegrityError as error:
            raise CommandError(
                'Only one platform administrator is allowed.',
            ) from error

        self.stdout.write(self.style.SUCCESS(
            f'{action} platform admin: {username}; single workspace: {workspace.name}',
        ))

    def _consolidate_workspaces(self, workspace):
        workspaces = Organization.objects.exclude(pk=workspace.pk).order_by('created_at')
        merged_settings = workspace.settings.get('merged_workspaces', [])
        quota = workspace.storage_quota_bytes

        for source in workspaces:
            merged_settings.append({
                'name': source.name,
                'slug': source.slug,
                'domain': source.domain,
                'settings': source.settings,
            })
            quota += source.storage_quota_bytes
            self._move_departments(source, workspace)
            self._move_roles(source, workspace)
            User.objects.filter(organization=source).update(organization=workspace)
            Document.objects.filter(organization=source).update(organization=workspace)
            source.delete()

        if merged_settings or workspace.storage_quota_bytes != quota:
            workspace.settings = {**workspace.settings, 'merged_workspaces': merged_settings}
            workspace.storage_quota_bytes = quota
            workspace.save(update_fields=['settings', 'storage_quota_bytes', 'updated_at'])

    @staticmethod
    def _move_departments(source, workspace):
        for department in Department.objects.filter(organization=source):
            original_code = department.code[:32]
            candidate = original_code
            suffix = slugify(source.slug)[:8] or 'legacy'
            index = 1
            while Department.objects.filter(
                organization=workspace,
                code=candidate,
            ).exists():
                tail = f'-{suffix[:7]}-{index}'
                candidate = f'{original_code[:32 - len(tail)]}{tail}'
                index += 1
            department.organization = workspace
            department.code = candidate
            department.save(update_fields=['organization', 'code'])

    @staticmethod
    def _move_roles(source, workspace):
        for role in Role.objects.filter(organization=source):
            original_name = role.name
            candidate = original_name
            suffix = slugify(source.slug)[:12] or 'legacy'
            index = 1
            while Role.objects.filter(
                organization=workspace,
                name=candidate,
            ).exists():
                marker = f' ({suffix}-{index})'
                candidate = f'{original_name[:100 - len(marker)]}{marker}'
                index += 1
            role.organization = workspace
            role.name = candidate
            role.save(update_fields=['organization', 'name'])
