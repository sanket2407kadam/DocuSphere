from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from apps.organizations.views import (
    PlatformOverviewView,
    WorkspaceOverviewView,
)
from apps.documents.views import DocumentViewSet

from .views import health_check

router = DefaultRouter()
router.register('documents', DocumentViewSet, basename='document')

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/health/', health_check, name='health-check'),
    path('api/v1/', include('apps.identity.urls')),
    path('api/v1/', include(router.urls)),
    path('api/v1/analytics/workspace/', WorkspaceOverviewView.as_view(), name='workspace-overview'),
    path('api/v1/analytics/platform/', PlatformOverviewView.as_view(), name='platform-overview'),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
]
