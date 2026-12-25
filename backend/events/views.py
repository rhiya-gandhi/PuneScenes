"""Public discovery, host workspace, and admin verification API endpoints."""

from datetime import timedelta
from django.db.models import Q
from django.utils import timezone
from rest_framework import pagination, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Event, EventLike, EventReminder, Notification, PushDevice, SupportRequest
from .permissions import IsAdminRole, IsHost
from .serializers import EventSerializer, NotificationSerializer, PublicEventSerializer, ReviewSerializer, SupportReplySerializer, SupportRequestSerializer
from .push import notify_role, notify_user


class DashboardPagination(pagination.PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100


class PublicEventViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PublicEventSerializer
    permission_classes = (AllowAny,)
    queryset = Event.objects.none()
    pagination_class = DashboardPagination

    def get_queryset(self):
        # Public pages only receive approved events that have not started.
        qs = Event.objects.filter(status=Event.Status.APPROVED, starts_at__gt=timezone.now())
        params = self.request.query_params
        if params.get('category'): qs = qs.filter(category__iexact=params['category'])
        if params.get('area'): qs = qs.filter(area__icontains=params['area'])
        if params.get('q'): qs = qs.filter(Q(title__icontains=params['q']) | Q(description__icontains=params['q']) | Q(venue__icontains=params['q']) | Q(area__icontains=params['q']))
        if params.get('free') == 'true': qs = qs.filter(price=0)
        elif params.get('free') == 'false': qs = qs.filter(price__gt=0)
        if params.get('date'):
            try:
                day = timezone.datetime.fromisoformat(params['date']).date()
                qs = qs.filter(starts_at__date=day)
            except ValueError as exc:
                raise ValidationError({'date': 'Use YYYY-MM-DD.'}) from exc
        ordering = params.get('ordering', 'starts_at')
        if ordering not in ('starts_at', '-starts_at', 'price', '-price'):
            raise ValidationError({'ordering': 'Allowed values: starts_at, -starts_at, price, -price.'})
        return qs.order_by(ordering)


class HostEventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer
    permission_classes = (IsAuthenticated, IsHost)
    parser_classes = (JSONParser, MultiPartParser, FormParser)
    pagination_class = DashboardPagination

    def get_queryset(self):
        qs = Event.objects.filter(host=self.request.user)
        tab = self.request.query_params.get('status')
        if tab in (Event.Status.PENDING, Event.Status.APPROVED, Event.Status.REJECTED, Event.Status.CHANGES_REQUESTED): qs = qs.filter(status=tab)
        if self.request.query_params.get('history') == 'true': qs = qs.filter(starts_at__lte=timezone.now())
        return qs

    def perform_create(self, serializer):
        event = serializer.save(host=self.request.user, status=Event.Status.PENDING)
        # Notify every registered admin browser as soon as a host submits an event.
        notify_role(
            'admin',
            'New event awaiting review',
            f'{event.title} is waiting for admin approval.',
            f'/dashboard/admin?event={event.pk}',
        )

    def perform_update(self, serializer):
        # The cutoff is enforced here as well as presented by the frontend; API clients cannot bypass it.
        target_start = serializer.validated_data.get('starts_at', serializer.instance.starts_at)
        if serializer.instance.starts_at - timezone.now() <= timedelta(hours=8) or target_start - timezone.now() <= timedelta(hours=8):
            raise PermissionDenied('Events can only be edited more than 8 hours before they start.')
        event = serializer.save()
        notify_role(
            'admin',
            'Updated event awaiting review',
            f'Updated event “{event.title}” is waiting for approval.',
            f'/dashboard/admin?event={event.pk}',
        )


class SupportRequestViewSet(viewsets.ModelViewSet):
    serializer_class = SupportRequestSerializer
    permission_classes = (IsAuthenticated, IsHost)
    http_method_names = ('get', 'post', 'head', 'options')
    pagination_class = DashboardPagination

    def get_queryset(self):
        return SupportRequest.objects.filter(host=self.request.user).select_related('event')

    def perform_create(self, serializer):
        serializer.save(host=self.request.user)

    @action(detail=True, methods=['post'], url_path='mark-reply-viewed')
    def mark_reply_viewed(self, request, pk=None):
        support_request = self.get_object()
        if not support_request.admin_reply:
            raise ValidationError({'reply': 'This request does not have an Admin reply yet.'})
        if support_request.reply_viewed_at is None:
            support_request.reply_viewed_at = timezone.now()
            support_request.save(update_fields=['reply_viewed_at'])
        return Response(SupportRequestSerializer(support_request, context={'request': request}).data)


class AdminReviewViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = EventSerializer
    permission_classes = (IsAuthenticated, IsAdminRole)
    queryset = Event.objects.all().select_related('host', 'host__host_profile')
    pagination_class = DashboardPagination

    def get_queryset(self):
        selected = self.request.query_params.get('status', Event.Status.PENDING)
        if selected not in (Event.Status.PENDING, Event.Status.APPROVED, Event.Status.REJECTED, Event.Status.CHANGES_REQUESTED):
            raise ValidationError({'status': 'Choose pending, approved, rejected, or changes_requested.'})
        return super().get_queryset().filter(status=selected)

    @action(detail=True, methods=['post'])
    def review(self, request, pk=None):
        event = self.get_object()
        if event.status != Event.Status.PENDING:
            raise ValidationError({'status': 'Only pending events can be reviewed.'})
        serializer = ReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        event.status = serializer.validated_data['status']
        event.admin_remark = serializer.validated_data.get('admin_remark', '').strip()
        event.reviewed_at = timezone.now()
        event.save(update_fields=['status', 'admin_remark', 'reviewed_at', 'updated_at'])
        decision = serializer.validated_data.get(
            'decision',
            'approve' if event.status == Event.Status.APPROVED else
            'changes' if event.status == Event.Status.CHANGES_REQUESTED else
            'reject',
        )
        remark_text = f' {event.admin_remark[:300]}' if event.admin_remark else ''
        if decision == 'approve':
            title = 'Your event has been approved'
            body = f'“{event.title}” has been approved.'
            status_path = 'approved'
        elif decision == 'changes':
            title = 'Changes have been requested for your event'
            body = f'Please update “{event.title}”.{remark_text}'
            status_path = 'changes_requested'
        else:
            title = 'Your event has been rejected'
            body = f'“{event.title}” has been rejected.{remark_text}'
            status_path = 'rejected'
        notify_user(
            event.host,
            title,
            body,
            f'/dashboard/host?event={event.pk}&status={status_path}',
        )
        return Response(EventSerializer(event).data)


class PushDeviceView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        token = request.data.get('token', '')
        if not isinstance(token, str) or not token.strip() or len(token) > 4096:
            raise ValidationError({'token': 'A valid Firebase Cloud Messaging token is required.'})
        # A browser installation follows the currently signed-in account on that browser.
        PushDevice.objects.update_or_create(token=token.strip(), defaults={'user': request.user})
        return Response({'registered': True}, status=201)

    def delete(self, request):
        token = request.data.get('token', '')
        PushDevice.objects.filter(user=request.user, token=token).delete()
        return Response(status=204)


class NotificationListView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        notifications = Notification.objects.filter(user=request.user)
        unread_count = notifications.filter(read_at__isnull=True).count()
        latest = notifications[:50]
        return Response({
            'results': NotificationSerializer(latest, many=True).data,
            'unread_count': unread_count,
        })


class NotificationReadView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, pk):
        notification = Notification.objects.filter(user=request.user, pk=pk).first()
        if notification is None:
            return Response({'detail': 'Notification not found.'}, status=404)
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=['read_at'])
        return Response(NotificationSerializer(notification).data)


class NotificationReadAllView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        Notification.objects.filter(user=request.user, read_at__isnull=True).update(read_at=timezone.now())
        return Response({'updated': True})


class ViewerEventInteractionView(APIView):
    permission_classes = (IsAuthenticated,)

    def _event(self, request, pk):
        if request.user.role != 'viewer':
            raise PermissionDenied('Only Viewer accounts can save events or set reminders.')
        try:
            return Event.objects.get(pk=pk, status=Event.Status.APPROVED, starts_at__gt=timezone.now())
        except Event.DoesNotExist as exc:
            raise ValidationError({'event': 'This event is not available for reminders.'}) from exc

    def get(self, request, pk):
        event = self._event(request, pk)
        reminder = EventReminder.objects.filter(user=request.user, event=event, sent_at__isnull=True).first()
        return Response({'liked': EventLike.objects.filter(user=request.user, event=event).exists(), 'remind_at': reminder.remind_at if reminder else None})

    def post(self, request, pk):
        event = self._event(request, pk)
        liked = request.data.get('liked')
        if liked is not None:
            if not isinstance(liked, bool):
                raise ValidationError({'liked': 'Use true or false.'})
            if liked:
                EventLike.objects.get_or_create(user=request.user, event=event)
            else:
                EventLike.objects.filter(user=request.user, event=event).delete()
        remind_at = request.data.get('remind_at')
        if remind_at:
            from rest_framework import serializers
            parsed = serializers.DateTimeField().run_validation(remind_at)
            if parsed <= timezone.now() or parsed >= event.starts_at:
                raise ValidationError({'remind_at': 'Reminder must be in the future and before the event starts.'})
            # Saving a reminder also saves the event to the Viewer’s liked list.
            EventLike.objects.get_or_create(user=request.user, event=event)
            EventReminder.objects.update_or_create(user=request.user, event=event, defaults={'remind_at': parsed, 'sent_at': None})
        elif 'remind_at' in request.data:
            EventReminder.objects.filter(user=request.user, event=event).delete()
        reminder = EventReminder.objects.filter(user=request.user, event=event, sent_at__isnull=True).first()
        return Response({'liked': EventLike.objects.filter(user=request.user, event=event).exists(), 'remind_at': reminder.remind_at if reminder else None}, status=200)


class AdminSupportViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = SupportRequestSerializer
    permission_classes = (IsAuthenticated, IsAdminRole)
    queryset = SupportRequest.objects.all().select_related('host', 'event')
    pagination_class = DashboardPagination

    def get_queryset(self):
        return super().get_queryset().filter(admin_reply='').exclude(status=SupportRequest.Status.RESOLVED)

    @action(detail=True, methods=['post'])
    def dismiss(self, request, pk=None):
        support_request = self.get_object()
        support_request.status = SupportRequest.Status.RESOLVED
        support_request.save(update_fields=['status'])
        return Response(SupportRequestSerializer(support_request, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def reply(self, request, pk=None):
        support_request = self.get_object()
        serializer = SupportReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        support_request.admin_reply = serializer.validated_data['reply']
        support_request.replied_at = timezone.now()
        support_request.reply_viewed_at = None
        if support_request.status == SupportRequest.Status.OPEN:
            support_request.status = SupportRequest.Status.IN_PROGRESS
        support_request.save(update_fields=['admin_reply', 'replied_at', 'reply_viewed_at', 'status'])
        notify_user(
            support_request.host,
            'Admin replied to your support request',
            f'{support_request.subject}: {support_request.admin_reply[:240]}',
            '/dashboard/host?panel=help',
        )
        return Response(SupportRequestSerializer(support_request, context={'request': request}).data)
