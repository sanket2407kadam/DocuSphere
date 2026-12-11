from rest_framework.permissions import BasePermission


class IsPlatformAdministrator(BasePermission):
    message = 'Platform administrator access is required.'

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.is_superuser or user.role == 'super_admin')
        )

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.is_superuser or user.role == 'super_admin':
            return True
        if getattr(obj, 'organization_id', None) != user.organization_id:
            return False
        return request.method in SAFE_METHODS or user.role == 'organization_admin'
