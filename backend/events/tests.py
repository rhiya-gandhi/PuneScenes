from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Event, Notification, PushDevice


User = get_user_model()


class PushDeviceApiTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            email='host@example.com',
            password='Pune#Arts2026_River',
            role=User.Role.HOST,
        )
        self.other_user = User.objects.create_user(
            email='viewer@example.com',
            password='Pune#Arts2026_River',
        )
        self.url = '/api/push-devices/'

    def test_registration_requires_authentication(self):
        response = self.client.post(self.url, {'token': 'anonymous-token'}, format='json')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertFalse(PushDevice.objects.exists())

    def test_registration_is_authenticated_and_token_moves_to_current_user(self):
        token = 'fcm-registration-token'
        self.client.force_authenticate(user=self.owner)
        first = self.client.post(self.url, {'token': token}, format='json')
        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PushDevice.objects.get(token=token).user, self.owner)

        self.client.force_authenticate(user=self.other_user)
        second = self.client.post(self.url, {'token': token}, format='json')
        self.assertEqual(second.status_code, status.HTTP_201_CREATED)
        self.assertEqual(PushDevice.objects.filter(token=token).count(), 1)
        self.assertEqual(PushDevice.objects.get(token=token).user, self.other_user)

    def test_user_cannot_remove_another_users_token(self):
        device = PushDevice.objects.create(user=self.owner, token='owner-token')
        self.client.force_authenticate(user=self.other_user)

        response = self.client.delete(self.url, {'token': device.token}, format='json')

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertTrue(PushDevice.objects.filter(pk=device.pk, user=self.owner).exists())


class EventPushWorkflowTests(APITestCase):
    def setUp(self):
        self.host = User.objects.create_user(
            email='host@example.com',
            password='Pune#Arts2026_River',
            role=User.Role.HOST,
        )
        self.admin = User.objects.create_user(
            email='admin@example.com',
            password='Pune#Arts2026_River',
            role=User.Role.ADMIN,
        )

    def event_data(self, **overrides):
        data = {
            'title': 'Pune Indie Music Night',
            'description': 'An evening of local music.',
            'category': 'Music & Concerts',
            'starts_at': (timezone.now() + timedelta(days=7)).isoformat(),
            'venue': 'Koregaon Park',
            'area': 'Pune',
            'price': '499.00',
        }
        data.update(overrides)
        return data

    def create_event(self):
        return Event.objects.create(
            host=self.host,
            title='Pune Indie Music Night',
            description='An evening of local music.',
            category='Music & Concerts',
            starts_at=timezone.now() + timedelta(days=7),
            venue='Koregaon Park',
            area='Pune',
            price='499.00',
        )

    @patch('events.views.notify_role')
    def test_new_and_updated_events_notify_admin_with_event_deep_link(self, notify_role):
        self.client.force_authenticate(user=self.host)

        created = self.client.post('/api/host/events/', self.event_data(), format='json')
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        event_id = created.data['id']
        notify_role.assert_called_once_with(
            'admin',
            'New event awaiting review',
            'Pune Indie Music Night is waiting for admin approval.',
            f'/dashboard/admin?event={event_id}',
        )

        notify_role.reset_mock()
        updated = self.client.patch(
            f'/api/host/events/{event_id}/',
            {'description': 'Updated event details.'},
            format='json',
        )
        self.assertEqual(updated.status_code, status.HTTP_200_OK)
        notify_role.assert_called_once_with(
            'admin',
            'Updated event awaiting review',
            'Updated event “Pune Indie Music Night” is waiting for approval.',
            f'/dashboard/admin?event={event_id}',
        )

    @patch('events.views.notify_user')
    def test_admin_change_request_sets_changes_requested_and_notifies_host(self, notify_user):
        event = self.create_event()
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            f'/api/admin/events/{event.pk}/review/',
            {
                'status': Event.Status.CHANGES_REQUESTED,
                'decision': 'changes',
                'admin_remark': 'Please add the venue address.',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        event.refresh_from_db()
        self.assertEqual(event.status, Event.Status.CHANGES_REQUESTED)
        self.assertEqual(event.admin_remark, 'Please add the venue address.')
        notify_user.assert_called_once_with(
            self.host,
            'Changes have been requested for your event',
            'Please update “Pune Indie Music Night”. Please add the venue address.',
            f'/dashboard/host?event={event.pk}&status=changes_requested',
        )

    @patch('events.views.notify_user')
    def test_event_approval_notifies_only_its_host(self, notify_user):
        event = self.create_event()
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            f'/api/admin/events/{event.pk}/review/',
            {'status': Event.Status.APPROVED, 'decision': 'approve'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        notify_user.assert_called_once_with(
            self.host,
            'Your event has been approved',
            '“Pune Indie Music Night” has been approved.',
            f'/dashboard/host?event={event.pk}&status=approved',
        )

    @patch('events.views.notify_user')
    def test_event_rejection_includes_the_admin_reason(self, notify_user):
        event = self.create_event()
        self.client.force_authenticate(user=self.admin)

        response = self.client.post(
            f'/api/admin/events/{event.pk}/review/',
            {
                'status': Event.Status.REJECTED,
                'decision': 'reject',
                'admin_remark': 'The event details could not be verified.',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        notify_user.assert_called_once_with(
            self.host,
            'Your event has been rejected',
            '“Pune Indie Music Night” has been rejected. The event details could not be verified.',
            f'/dashboard/host?event={event.pk}&status=rejected',
        )

    @patch('events.push.send_to_users', side_effect=RuntimeError('FCM unavailable'))
    def test_push_delivery_failure_does_not_fail_event_approval(self, _send_to_users):
        event = self.create_event()
        self.client.force_authenticate(user=self.admin)

        with self.assertLogs('events.push', level='ERROR'):
            response = self.client.post(
                f'/api/admin/events/{event.pk}/review/',
                {'status': Event.Status.APPROVED, 'decision': 'approve'},
                format='json',
            )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        event.refresh_from_db()
        self.assertEqual(event.status, Event.Status.APPROVED)


class NotificationInboxTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            email='host@example.com',
            password='Pune#Arts2026_River',
            role=User.Role.HOST,
        )
        self.other_user = User.objects.create_user(
            email='admin@example.com',
            password='Pune#Arts2026_River',
            role=User.Role.VIEWER,
        )
        self.url = '/api/notifications/'

    def test_inbox_is_authenticated_and_scoped_to_current_user(self):
        mine = Notification.objects.create(
            user=self.owner,
            title='Event approved',
            body='Your event was approved.',
            url='/dashboard/host?event=2',
        )
        Notification.objects.create(
            user=self.other_user,
            title='New submission',
            body='Review an event.',
            url='/dashboard/admin?event=2',
        )

        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.owner)
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['unread_count'], 1)
        self.assertEqual([item['id'] for item in response.data['results']], [mine.id])

    def test_user_can_mark_own_notifications_read_but_not_other_users(self):
        mine = Notification.objects.create(user=self.owner, title='Mine', body='Hello.')
        theirs = Notification.objects.create(user=self.other_user, title='Theirs', body='Hello.')
        self.client.force_authenticate(user=self.owner)

        forbidden = self.client.post(f'/api/notifications/{theirs.id}/read/')
        self.assertEqual(forbidden.status_code, status.HTTP_404_NOT_FOUND)

        marked = self.client.post(f'/api/notifications/{mine.id}/read/')
        self.assertEqual(marked.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(marked.data['read_at'])

        self.client.post('/api/notifications/read-all/')
        self.assertEqual(
            Notification.objects.filter(user=self.owner, read_at__isnull=True).count(),
            0,
        )

    @patch('events.push._firebase_app', return_value=None)
    def test_role_notifications_are_saved_for_matching_active_users_without_fcm(self, _firebase_app):
        active_admin = User.objects.create_user(
            email='active-admin@example.com',
            password='Pune#Arts2026_River',
            role=User.Role.ADMIN,
            is_active=True,
        )
        User.objects.create_user(
            email='inactive-admin@example.com',
            password='Pune#Arts2026_River',
            role=User.Role.ADMIN,
            is_active=False,
        )

        from .push import notify_role
        notify_role('admin', 'New event', 'Review the event.', '/dashboard/admin?event=7')

        self.assertCountEqual(
            list(Notification.objects.values_list('user_id', flat=True)),
            [active_admin.id],
        )
