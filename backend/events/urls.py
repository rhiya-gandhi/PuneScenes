from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import AdminReviewViewSet, AdminSupportViewSet, HostEventViewSet, ItineraryCategoriesView, ItineraryPlanView, ItineraryView, NotificationListView, NotificationReadAllView, NotificationReadView, PublicEventViewSet, PushDeviceView, SupportRequestViewSet, ViewerEventInteractionView, ViewerSavedEventsView

router = DefaultRouter()
router.register('events', PublicEventViewSet, basename='public-events')
router.register('host/events', HostEventViewSet, basename='host-events')
router.register('host/support', SupportRequestViewSet, basename='host-support')
router.register('admin/events', AdminReviewViewSet, basename='admin-events')
router.register('admin/support', AdminSupportViewSet, basename='admin-support')

urlpatterns = router.urls + [
    path('push-devices/', PushDeviceView.as_view(), name='push-device'),
    path('notifications/', NotificationListView.as_view(), name='notification-list'),
    path('notifications/read-all/', NotificationReadAllView.as_view(), name='notification-read-all'),
    path('notifications/<int:pk>/read/', NotificationReadView.as_view(), name='notification-read'),
    path('viewer/events/<int:pk>/interaction/', ViewerEventInteractionView.as_view(), name='viewer-event-interaction'),
    path('viewer/events/saved/', ViewerSavedEventsView.as_view(), name='viewer-saved-events'),
    path('viewer/itinerary/categories/', ItineraryCategoriesView.as_view(), name='itinerary-categories'),
    path('viewer/itinerary/plan/', ItineraryPlanView.as_view(), name='itinerary-plan'),
    path('viewer/itinerary/', ItineraryView.as_view(), name='itinerary'),
]
