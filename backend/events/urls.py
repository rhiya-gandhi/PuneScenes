from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import AdminReviewViewSet, AdminSupportViewSet, HostEventViewSet, PublicEventViewSet, PushDeviceView, SupportRequestViewSet, ViewerEventInteractionView

router = DefaultRouter()
router.register('events', PublicEventViewSet, basename='public-events')
router.register('host/events', HostEventViewSet, basename='host-events')
router.register('host/support', SupportRequestViewSet, basename='host-support')
router.register('admin/events', AdminReviewViewSet, basename='admin-events')
router.register('admin/support', AdminSupportViewSet, basename='admin-support')

urlpatterns = router.urls + [
    path('push-devices/', PushDeviceView.as_view(), name='push-device'),
    path('viewer/events/<int:pk>/interaction/', ViewerEventInteractionView.as_view(), name='viewer-event-interaction'),
]
