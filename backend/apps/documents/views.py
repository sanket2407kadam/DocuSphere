from django.db.models import Q
from django.http import FileResponse
from pathlib import PurePath
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.identity.models import User
from .models import Document
from .serializers import (
    DocumentMetadataSerializer,
    DocumentSerializer,
    DocumentUploadSerializer,
)


PREVIEW_CONTENT_TYPES = {
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.pdf': 'application/pdf',
    '.png': 'image/png',
}


class DocumentAccessPermission(BasePermission):
    message = 'Your account does not have permission to perform this document action.'

    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False

        if view.action == 'create':
            permission_code = 'documents.upload'
        elif view.action == 'download':
            permission_code = 'documents.download'
        elif view.action in {'update', 'partial_update'}:
            permission_code = 'documents.edit'
        elif request.method == 'DELETE':
            permission_code = 'documents.delete'
        else:
            permission_code = 'documents.view'

        user = request.user
        if user.is_superuser or user.role == User.Role.SUPER_ADMIN:
            return True
        if user.custom_role_id:
            return user.custom_role.permissions.filter(code=permission_code).exists()
        if user.role == User.Role.VIEWER:
            return permission_code in {'documents.view', 'documents.download'}
        if user.role in {
            User.Role.EMPLOYEE,
            User.Role.DEPARTMENT_MANAGER,
            User.Role.ORGANIZATION_ADMIN,
        }:
            return permission_code in {
                'documents.view',
                'documents.upload',
                'documents.edit',
                'documents.download',
                'documents.delete',
            }
        return False


class DocumentViewSet(viewsets.ModelViewSet):
    permission_classes = [DocumentAccessPermission]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        organization_id = self.request.user.organization_id
        queryset = Document.objects.select_related(
            'organization',
            'uploaded_by',
        ).filter(organization_id=organization_id)
        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(original_filename__icontains=search)
                | Q(uploaded_by__first_name__icontains=search)
                | Q(uploaded_by__last_name__icontains=search)
                | Q(uploaded_by__username__icontains=search)
            )
        return queryset

    def get_serializer_class(self):
        if self.action == 'create':
            return DocumentUploadSerializer
        if self.action in {'update', 'partial_update'}:
            return DocumentMetadataSerializer
        return DocumentSerializer

    def perform_update(self, serializer):
        user = self.request.user
        is_platform_admin = user.is_superuser or user.role == User.Role.SUPER_ADMIN
        if serializer.instance.uploaded_by_id != user.id and not is_platform_admin:
            raise PermissionDenied('You can only edit documents you uploaded.')
        serializer.save()

    def perform_destroy(self, instance):
        user = self.request.user
        is_platform_admin = user.is_superuser or user.role == User.Role.SUPER_ADMIN
        if instance.uploaded_by_id != user.id and not is_platform_admin:
            raise PermissionDenied('You can only delete documents you uploaded.')
        instance.delete()

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        document = self.get_object()
        response = FileResponse(
            document.file.open('rb'),
            as_attachment=True,
            filename=document.original_filename,
            content_type='application/octet-stream',
        )
        response['X-Content-Type-Options'] = 'nosniff'
        return response

    @action(detail=True, methods=['get'])
    def preview(self, request, pk=None):
        document = self.get_object()
        extension = PurePath(document.original_filename).suffix.lower()
        content_type = PREVIEW_CONTENT_TYPES.get(extension)
        if not content_type:
            raise ValidationError('Preview is available for PDF and image files only.')

        response = FileResponse(
            document.file.open('rb'),
            as_attachment=False,
            filename=document.original_filename,
            content_type=content_type,
        )
        response['X-Content-Type-Options'] = 'nosniff'
        return response
