from datetime import timedelta

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.documents.models import Document
from apps.identity.models import LoginActivity, User
from .permissions import IsPlatformAdministrator
from .models import Organization


def _daily_counts(queryset, date_field, start_date):
    date_filter = {f'{date_field}__date__gte': start_date}
    return {
        row['day'].isoformat(): row['total']
        for row in queryset.filter(**date_filter)
        .annotate(day=TruncDate(date_field, tzinfo=timezone.get_current_timezone()))
        .values('day')
        .annotate(total=Count('id'))
    }


class WorkspaceOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        organization_id = request.user.organization_id
        if not organization_id:
            return Response({
                'organization': None,
                'departments': 0,
                'users': 0,
                'custom_roles': 0,
                'documents': 0,
                'storage_used_bytes': 0,
                'storage_quota_bytes': 0,
            })

        organization = Organization.objects.annotate(
            department_count=Count('departments', distinct=True),
            user_count=Count(
                'users',
                filter=~Q(users__role=User.Role.SUPER_ADMIN),
                distinct=True,
            ),
            role_count=Count('custom_roles', distinct=True),
        ).get(id=organization_id)
        document_stats = Document.objects.filter(
            organization_id=organization_id,
        ).aggregate(
            documents=Count('id'),
            storage_used_bytes=Sum('file_size'),
        )
        return Response({
            'organization': organization.name,
            'departments': organization.department_count,
            'users': organization.user_count,
            'custom_roles': organization.role_count,
            'documents': document_stats['documents'],
            'storage_used_bytes': document_stats['storage_used_bytes'] or 0,
            'storage_quota_bytes': organization.storage_quota_bytes,
        })


class PlatformOverviewView(APIView):
    permission_classes = [IsPlatformAdministrator]

    def get(self, request):
        today = timezone.localdate()
        start_date = today - timedelta(days=6)
        users = User.objects.exclude(role=User.Role.SUPER_ADMIN)
        documents = Document.objects.all()
        sign_ins = LoginActivity.objects.filter(
            succeeded=True,
            user__role__in=[
                User.Role.ORGANIZATION_ADMIN,
                User.Role.DEPARTMENT_MANAGER,
                User.Role.EMPLOYEE,
                User.Role.VIEWER,
            ],
        )
        user_activity = _daily_counts(users, 'date_joined', start_date)
        document_activity = _daily_counts(documents, 'created_at', start_date)
        sign_in_activity = _daily_counts(sign_ins, 'timestamp', start_date)
        activity = [
            {
                'date': (start_date + timedelta(days=offset)).isoformat(),
                'new_users': user_activity.get(
                    (start_date + timedelta(days=offset)).isoformat(),
                    0,
                ),
                'uploads': document_activity.get(
                    (start_date + timedelta(days=offset)).isoformat(),
                    0,
                ),
                'sign_ins': sign_in_activity.get(
                    (start_date + timedelta(days=offset)).isoformat(),
                    0,
                ),
            }
            for offset in range(7)
        ]
        return Response({
            'users': users.count(),
            'active_users': users.filter(is_active=True).count(),
            'documents': documents.count(),
            'storage_used_bytes': documents.aggregate(
                total=Sum('file_size'),
            )['total'] or 0,
            'new_users_7d': sum(user_activity.values()),
            'uploads_7d': sum(document_activity.values()),
            'sign_ins_7d': sum(sign_in_activity.values()),
            'activity': activity,
        })
