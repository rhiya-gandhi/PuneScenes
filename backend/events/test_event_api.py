from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Event


User = get_user_model()


class HostEventApiTests(APITestCase):
    """Check host event validation and per-host access boundaries."""

    def setUp(self):
        self.host = User.objects.create_user(email='host@example.com', password='SafeTestPassword2026!', role=User.Role.HOST)
        self.other_host = User.objects.create_user(email='other@example.com', password='SafeTestPassword2026!', role=User.Role.HOST)
        self.viewer = User.objects.create_user(email='viewer@example.com', password='SafeTestPassword2026!')
        self.payload = {
            'title': 'Pune Art Walk',
            'description': 'A guided walk through local galleries.',
            'category': 'Exhibitions',
            'starts_at': (timezone.now() + timedelta(days=5)).isoformat(),
            'ends_at': (timezone.now() + timedelta(days=5, hours=2)).isoformat(),
            'venue': 'Camp',
            'area': 'Pune',
            'price': '0',
        }

    @patch('events.views.notify_role')
    def test_host_can_create_event_and_event_starts_pending(self, _notify_role):
        self.client.force_authenticate(self.host)
        response = self.client.post('/api/host/events/', self.payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['status'], Event.Status.PENDING)
        self.assertEqual(Event.objects.get(pk=response.data['id']).host, self.host)

    def test_required_fields_are_validated(self):
        self.client.force_authenticate(self.host)
        response = self.client.post('/api/host/events/', {'title': 'Missing details'}, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('description', response.data)

    def test_host_cannot_edit_another_hosts_event(self):
        event = Event.objects.create(
            host=self.other_host, title='Other event', description='Details', category='Meetups',
            starts_at=timezone.now() + timedelta(days=5), venue='Camp', area='Pune', price='0',
        )
        self.client.force_authenticate(self.host)
        response = self.client.patch(f'/api/host/events/{event.pk}/', {'title': 'Changed'}, format='json')

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        event.refresh_from_db()
        self.assertEqual(event.title, 'Other event')

    def test_viewer_cannot_create_host_event(self):
        self.client.force_authenticate(self.viewer)
        response = self.client.post('/api/host/events/', self.payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class AdminEventReviewApiTests(APITestCase):
    """Check admin review authorization and state changes."""

    def setUp(self):
        self.host = User.objects.create_user(email='host@example.com', password='SafeTestPassword2026!', role=User.Role.HOST)
        self.admin = User.objects.create_user(email='admin@example.com', password='SafeTestPassword2026!', role=User.Role.ADMIN)
        self.viewer = User.objects.create_user(email='viewer@example.com', password='SafeTestPassword2026!')
        self.event = Event.objects.create(
            host=self.host, title='Pune Art Walk', description='Gallery walk', category='Exhibitions',
            starts_at=timezone.now() + timedelta(days=5), venue='Camp', area='Pune', price='0',
        )

    @patch('events.views.notify_user')
    def test_admin_can_approve_pending_event(self, _notify_user):
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            f'/api/admin/events/{self.event.pk}/review/',
            {'status': Event.Status.APPROVED, 'decision': 'approve'}, format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.event.refresh_from_db()
        self.assertEqual(self.event.status, Event.Status.APPROVED)

    def test_viewer_cannot_review_event(self):
        self.client.force_authenticate(self.viewer)
        response = self.client.post(
            f'/api/admin/events/{self.event.pk}/review/',
            {'status': Event.Status.APPROVED, 'decision': 'approve'}, format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
