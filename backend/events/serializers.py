"""Input validation and API representations for event workflows."""

from datetime import timedelta
from django.utils import timezone
from rest_framework import serializers
from .models import Event, Notification, SupportRequest


class EventSerializer(serializers.ModelSerializer):
    ends_at = serializers.DateTimeField(required=True, allow_null=False)
    host_name = serializers.SerializerMethodField()
    can_edit = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = ('id', 'title', 'description', 'category', 'starts_at', 'ends_at', 'venue', 'area', 'address', 'price', 'poster', 'registration_url', 'status', 'admin_remark', 'submitted_at', 'updated_at', 'reviewed_at', 'host_name', 'can_edit')
        read_only_fields = ('id', 'status', 'admin_remark', 'submitted_at', 'updated_at', 'reviewed_at', 'host_name', 'can_edit')

    def get_host_name(self, obj):
        return obj.host.host_profile.organization_name if hasattr(obj.host, 'host_profile') else 'Pune Scenes Host'

    def get_can_edit(self, obj):
        # Match the server-side cutoff so the UI can explain why editing is disabled.
        return obj.starts_at - timezone.now() > timedelta(hours=8)

    def validate(self, attrs):
        starts_at = attrs.get('starts_at', getattr(self.instance, 'starts_at', None))
        ends_at = attrs.get('ends_at', getattr(self.instance, 'ends_at', None))
        if starts_at and starts_at <= timezone.now():
            raise serializers.ValidationError({'starts_at': 'Event start must be in the future.'})
        if not ends_at:
            raise serializers.ValidationError({'ends_at': 'Add an end date and time for this event.'})
        if starts_at and ends_at <= starts_at:
            raise serializers.ValidationError({'ends_at': 'End time must be after start time.'})
        poster = attrs.get('poster')
        if poster and poster.size > 5 * 1024 * 1024:
            raise serializers.ValidationError({'poster': 'Poster must be 5 MB or smaller.'})
        return attrs

    def update(self, instance, validated_data):
        # Any edit requires fresh admin review, removing a previously approved event from public listings.
        instance = super().update(instance, validated_data)
        instance.status = Event.Status.PENDING
        instance.admin_remark = ''
        instance.reviewed_at = None
        instance.save(update_fields=['status', 'admin_remark', 'reviewed_at', 'updated_at'])
        return instance


class PublicEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ('id', 'title', 'description', 'category', 'starts_at', 'ends_at', 'venue', 'area', 'address', 'price', 'poster', 'registration_url')


class ReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[Event.Status.APPROVED, Event.Status.REJECTED, Event.Status.CHANGES_REQUESTED])
    admin_remark = serializers.CharField(required=False, allow_blank=True, max_length=5000)
    decision = serializers.ChoiceField(choices=('approve', 'reject', 'changes'), required=False)

    def validate(self, attrs):
        decision = attrs.get('decision')
        status = attrs['status']
        if decision == 'approve' and status != Event.Status.APPROVED:
            raise serializers.ValidationError({'status': 'Approve decisions must use the approved status.'})
        if decision == 'reject' and status != Event.Status.REJECTED:
            raise serializers.ValidationError({'status': 'Reject decisions must use the rejected status.'})
        if decision == 'changes' and status != Event.Status.CHANGES_REQUESTED:
            raise serializers.ValidationError({'status': 'Change requests must use the changes_requested status.'})
        return attrs


class SupportRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupportRequest
        fields = ('id', 'event', 'subject', 'message', 'admin_reply', 'replied_at', 'reply_viewed_at', 'status', 'created_at')
        read_only_fields = ('id', 'admin_reply', 'replied_at', 'reply_viewed_at', 'status', 'created_at')

    def validate_event(self, value):
        if value and value.host_id != self.context['request'].user.id:
            raise serializers.ValidationError('Choose one of your own events.')
        return value


class SupportReplySerializer(serializers.Serializer):
    reply = serializers.CharField(max_length=5000, trim_whitespace=True)

    def validate_reply(self, value):
        if not value:
            raise serializers.ValidationError('Write a reply before sending it.')
        return value


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ('id', 'title', 'body', 'url', 'created_at', 'read_at')
        read_only_fields = fields
