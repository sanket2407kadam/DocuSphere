from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.utils.text import slugify
from rest_framework import serializers

from apps.organizations.models import Organization
from .models import User


class UserSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(
        source='organization.name',
        read_only=True,
    )
    department_name = serializers.CharField(
        source='department.name',
        read_only=True,
    )
    document_permissions = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'role', 'organization', 'organization_name', 'department',
            'department_name', 'document_permissions',
            'phone', 'job_title', 'email_verified', 'is_active', 'is_superuser',
            'date_joined', 'last_login',
        ]
        read_only_fields = [
            'id', 'organization', 'role', 'email_verified', 'is_active', 'is_superuser',
            'date_joined', 'last_login',
        ]

    def get_document_permissions(self, user):
        if user.is_superuser or user.role == User.Role.SUPER_ADMIN:
            return [
                'documents.view',
                'documents.upload',
                'documents.edit',
                'documents.download',
                'documents.delete',
            ]
        if user.custom_role_id:
            return list(user.custom_role.permissions.filter(
                code__startswith='documents.',
            ).values_list('code', flat=True))
        if user.role == User.Role.VIEWER:
            return ['documents.view', 'documents.download']
        if user.role in {
            User.Role.EMPLOYEE,
            User.Role.DEPARTMENT_MANAGER,
            User.Role.ORGANIZATION_ADMIN,
        }:
            return [
                'documents.view',
                'documents.upload',
                'documents.edit',
                'documents.download',
                'documents.delete',
            ]
        return []


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = authenticate(
            username=attrs['username'],
            password=attrs['password'],
        )
        if not user or not user.is_active:
            raise serializers.ValidationError('Invalid username or password.')
        attrs['user'] = user
        return attrs


class RegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=12)

    def validate_username(self, value):
        if value.casefold() == settings.PLATFORM_ADMIN_USERNAME.casefold():
            raise serializers.ValidationError('This username is reserved.')
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('This username is already in use.')
        return value

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('This email is already in use.')
        return value

    def validate_password(self, value):
        candidate = User(
            username=self.initial_data.get('username', ''),
            email=self.initial_data.get('email', ''),
            first_name=self.initial_data.get('first_name', ''),
            last_name=self.initial_data.get('last_name', ''),
        )
        validate_password(value, user=candidate)
        return value

    def create(self, validated_data):
        workspace_slug = slugify(settings.PLATFORM_WORKSPACE_NAME)
        if not workspace_slug:
            raise serializers.ValidationError({
                'detail': 'User registration is unavailable because the workspace is not configured.',
            })
        organization, _ = Organization.objects.get_or_create(
            slug=workspace_slug,
            defaults={'name': settings.PLATFORM_WORKSPACE_NAME},
        )

        password = validated_data.pop('password')
        return User.objects.create_user(
            **validated_data,
            password=password,
            organization=organization,
            role=User.Role.EMPLOYEE,
        )


