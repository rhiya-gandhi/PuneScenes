"""Public discovery, host workspace, and admin verification API endpoints."""

from datetime import datetime, time, timedelta
import logging
from django.db.models import Q
from django.utils import timezone
from rest_framework import pagination, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Event, EventLike, EventReminder, ItineraryEvent, UserItinerary, Notification, PushDevice, SupportRequest
from .permissions import IsAdminRole, IsHost
from .serializers import EventSerializer, NotificationSerializer, PublicEventSerializer, ReviewSerializer, SupportReplySerializer, SupportRequestSerializer
from .push import notify_role, notify_user

logger = logging.getLogger(__name__)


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


class ViewerSavedEventsView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if request.user.role != 'viewer':
            raise PermissionDenied('Only Viewer accounts can view saved events.')
        events = Event.objects.filter(
            likes__user=request.user,
            status=Event.Status.APPROVED,
            starts_at__gt=timezone.now(),
        ).order_by('starts_at')
        serializer = PublicEventSerializer(events, many=True, context={'request': request})
        return Response(serializer.data)


def validate_itinerary_payload(data):
    from datetime import date, time
    from rest_framework.exceptions import ValidationError
    try:
        start = date.fromisoformat(data.get('start_date', ''))
        days = int(data.get('days', 0))
        availability = data.get('availability', {})
        categories = data.get('categories')
        event_ids = data.get('event_ids', [])
    except (TypeError, ValueError):
        raise ValidationError({'detail': 'Provide a valid start date and duration.'})
    if start < timezone.localdate() or not 1 <= days <= 7:
        raise ValidationError({'detail': 'Choose today or a future date and a duration from 1 to 7 days.'})
    if not isinstance(availability, dict) or (categories is not None and not isinstance(categories, list)) or not isinstance(event_ids, list):
        raise ValidationError({'detail': 'Availability, categories, and event_ids must be lists or objects.'})
    dates = [(start + timedelta(days=i)).isoformat() for i in range(days)]
    for day in dates:
        config = availability.get(day)
        if not isinstance(config, dict):
            raise ValidationError({'availability': f'Availability is required for {day}.'})
        slots = [{'start': '00:00', 'end': '23:59'}] if config.get('full_day') else config.get('slots', [])
        if not slots:
            raise ValidationError({'availability': f'Add at least one available time slot for {day}.'})
        parsed = []
        for slot in slots:
            try:
                left, right = time.fromisoformat(slot['start']), time.fromisoformat(slot['end'])
            except (KeyError, TypeError, ValueError):
                raise ValidationError({'availability': f'Use valid start and end times for {day}.'})
            if left >= right:
                raise ValidationError({'availability': f'Availability must end after it starts on {day}.'})
            parsed.append((left, right))
        parsed.sort()
        if any(parsed[i][0] < parsed[i-1][1] for i in range(1, len(parsed))):
            raise ValidationError({'availability': f'Availability slots overlap on {day}.'})
    return start, start + timedelta(days=days-1), availability, categories, event_ids


def itinerary_event_day(event, start, end, availability):
    """Return the first planned day whose available slot overlaps this event."""
    local_tz = timezone.get_current_timezone()
    event_start = timezone.localtime(event.starts_at)
    event_end = timezone.localtime(event.ends_at) if event.ends_at else None

    for offset in range((end - start).days + 1):
        day = start + timedelta(days=offset)
        config = availability[day.isoformat()]
        slots = [{'start': '00:00', 'end': '23:59'}] if config.get('full_day') else config.get('slots', [])
        for slot in slots:
            slot_start = timezone.make_aware(datetime.combine(day, time.fromisoformat(slot['start'])), local_tz)
            slot_end = timezone.make_aware(datetime.combine(day, time.fromisoformat(slot['end'])), local_tz)
            if event_end is None:
                if slot_start <= event_start <= slot_end:
                    return day.isoformat()
            elif event_start.date() == event_end.date() == day:
                if slot_start <= event_start and event_end <= slot_end:
                    return day.isoformat()
            elif event_start < slot_end and event_end > slot_start:
                return day.isoformat()
    return None


class ItineraryView(APIView):
    permission_classes = (IsAuthenticated,)

    def _viewer(self, request):
        if request.user.role not in ('viewer', 'host', 'admin'):
            raise PermissionDenied('Itineraries are available to signed-in accounts.')

    def get(self, request):
        self._viewer(request)
        itinerary = UserItinerary.objects.filter(user=request.user).prefetch_related('items__event').first()
        if not itinerary:
            return Response(None)
        all_events = [item.event for item in itinerary.items.all()]
        events = [event for event in all_events if event.status == Event.Status.APPROVED and (event.ends_at or event.starts_at) > timezone.now()]
        past_events = [event for event in all_events if (event.ends_at or event.starts_at) <= timezone.now()]
        from .serializers import PublicEventSerializer
        return Response({'id': itinerary.id, 'start_date': itinerary.start_date, 'end_date': itinerary.end_date,
                         'categories': itinerary.categories, 'availability': itinerary.availability,
                         'events': PublicEventSerializer(events, many=True, context={'request': request}).data,
                         'past_events': PublicEventSerializer(past_events, many=True, context={'request': request}).data})

    def post(self, request):
        self._viewer(request)
        start, end, availability, categories, ids = validate_itinerary_payload(request.data)
        local_tz = timezone.get_current_timezone()
        range_start = timezone.make_aware(datetime.combine(start, time.min), local_tz)
        range_end = timezone.make_aware(datetime.combine(end + timedelta(days=1), time.min), local_tz)
        qs = Event.objects.filter(id__in=ids, status=Event.Status.APPROVED, starts_at__gt=timezone.now(), starts_at__lt=range_end).filter(
            Q(ends_at__gt=range_start) | Q(ends_at__isnull=True, starts_at__gte=range_start)
        )
        if categories:
            qs = qs.filter(category__in=categories)
        events = list(qs.order_by('starts_at'))
        if len(events) != len(set(ids)):
            raise ValidationError({'event_ids': 'One or more events are unavailable or outside the selected dates.'})
        for event in events:
            if not itinerary_event_day(event, start, end, availability):
                raise ValidationError({'event_ids': f'{event.title} falls outside your availability.'})
        for previous, current in zip(events, events[1:]):
            if previous.ends_at and previous.ends_at > current.starts_at:
                raise ValidationError({'event_ids': f'{previous.title} overlaps {current.title}.'})
        old_itineraries = UserItinerary.objects.filter(user=request.user)
        old_event_ids = set(ItineraryEvent.objects.filter(itinerary__in=old_itineraries).values_list('event_id', flat=True))
        history_ids = list(Event.objects.filter(id__in=old_event_ids, ends_at__lte=timezone.now()).values_list('id', flat=True))
        itinerary = UserItinerary.objects.create(user=request.user, start_date=start, end_date=end, categories=categories or [], availability=availability)
        ItineraryEvent.objects.bulk_create([ItineraryEvent(itinerary=itinerary, event_id=event_id) for event_id in history_ids] + [ItineraryEvent(itinerary=itinerary, event=e) for e in events])
        selected_ids = {event.id for event in events}
        EventReminder.objects.filter(user=request.user, event_id__in=old_event_ids - selected_ids, sent_at__isnull=True).delete()
        old_itineraries.exclude(pk=itinerary.pk).delete()
        for event in events:
            reminder_at = event.starts_at - timedelta(hours=2)
            # If a user saves within two hours of start, make the reminder due on the
            # next scheduler pass instead of silently skipping it.
            EventReminder.objects.update_or_create(user=request.user, event=event, defaults={'remind_at': max(reminder_at, timezone.now()), 'sent_at': None})
        logger.info('[ITINERARY] Saved itinerary %s for user %s with %s events.', itinerary.id, request.user.id, len(events))
        return Response({'id': itinerary.id, 'saved': len(events)}, status=201)

    def delete(self, request):
        self._viewer(request)
        itinerary_ids = UserItinerary.objects.filter(user=request.user).values_list('id', flat=True)
        event_ids = ItineraryEvent.objects.filter(itinerary_id__in=itinerary_ids).values_list('event_id', flat=True)
        EventReminder.objects.filter(user=request.user, event_id__in=event_ids, sent_at__isnull=True).delete()
        UserItinerary.objects.filter(user=request.user).delete()
        return Response(status=204)


class ItineraryCategoriesView(APIView):
    permission_classes = (IsAuthenticated,)
    def get(self, request):
        return Response(list(Event.objects.filter(status=Event.Status.APPROVED, starts_at__gt=timezone.now()).order_by().values_list('category', flat=True).distinct()))


class ItineraryPlanView(APIView):
    permission_classes = (IsAuthenticated,)
    def post(self, request):
        if request.user.role not in ('viewer', 'host', 'admin'): raise PermissionDenied('Planning is available to signed-in accounts.')
        start, end, availability, categories, _ = validate_itinerary_payload({**request.data, 'event_ids': []})
        local_tz = timezone.get_current_timezone()
        range_start = timezone.make_aware(datetime.combine(start, time.min), local_tz)
        range_end = timezone.make_aware(datetime.combine(end + timedelta(days=1), time.min), local_tz)
        qs = Event.objects.filter(status=Event.Status.APPROVED, starts_at__gt=timezone.now(), starts_at__lt=range_end).filter(
            Q(ends_at__gt=range_start) | Q(ends_at__isnull=True, starts_at__gte=range_start)
        )
        if categories is not None:
            qs = qs.filter(category__in=categories)
        matches = []
        for event in qs.order_by('starts_at'):
            plan_day = itinerary_event_day(event, start, end, availability)
            if plan_day: matches.append((event, plan_day))
        from .serializers import PublicEventSerializer
        logger.info('[ITINERARY] %s eligible events found for user %s.', len(matches), request.user.id)
        data = PublicEventSerializer([event for event, _ in matches], many=True, context={'request': request}).data
        for item, (_, plan_day) in zip(data, matches):
            item['plan_date'] = plan_day
        return Response(data)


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
