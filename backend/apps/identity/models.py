import uuid

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q


class User(AbstractUser):
    class Role(models.TextChoices):
        SUPER_ADMIN = 'super_admin', 'Super Admin'
        ORGANIZATION_ADMIN = 'organization_admin', 'Organization Admin'
        DEPARTMENT_MANAGER = 'department_manager', 'Department Manager'
        EMPLOYEE = 'employee', 'Employee'
        VIEWER = 'viewer', 'Viewer'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(
        'organizations.Organization',
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name='users',
    )
    role = models.CharField(max_length=32, choices=Role.choices, default=Role.EMPLOYEE)
    department = models.ForeignKey(
        'organizations.Department',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='users',
    )
    custom_role = models.ForeignKey(
        'organizations.Role',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='assigned_users',
    )
    phone = models.CharField(max_length=32, blank=True)
    job_title = models.CharField(max_length=128, blank=True)
    email_verified = models.BooleanField(default=False)

    class Meta:
        indexes = [
            models.Index(fields=['organization', 'role']),
            models.Index(fields=['organization', 'is_active']),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['role'],
                condition=Q(role='super_admin'),
                name='unique_platform_admin_role',
            ),
        ]

    def __str__(self):
        return self.email or self.username

    def save(self, *args, **kwargs):
        if self.is_superuser and self.role != self.Role.SUPER_ADMIN:
            self.role = self.Role.SUPER_ADMIN
            update_fields = kwargs.get('update_fields')
            if update_fields is not None:
                kwargs['update_fields'] = set(update_fields) | {'role'}
        super().save(*args, **kwargs)


class LoginActivity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='login_activities')
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=512, blank=True)
    succeeded = models.BooleanField(default=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']
        indexes = [models.Index(fields=['user', 'timestamp'])]
