from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Event, UserItinerary


User = get_user_model()


class ItineraryApiTests(APITestCase):
    """Verify itinerary ownership and reject overlapping event selections."""

    def setUp(self):
        self.viewer = User.objects.create_user(email='viewer@example.com', password='SafeTestPassword2026!')
        self.other_viewer = User.objects.create_user(email='other@example.com', password='SafeTestPassword2026!')
        self.host = User.objects.create_user(email='host@example.com', password='SafeTestPassword2026!', role=User.Role.HOST)
        self.day = timezone.localdate() + timedelta(days=5)

    def make_event(self, title, start_hour, end_hour):
        start = timezone.make_aware(datetime.combine(self.day, time(hour=start_hour)))
        end = timezone.make_aware(datetime.combine(self.day, time(hour=end_hour)))
        return Event.objects.create(
            host=self.host, title=title, description='Event details', category='Meetups',
            starts_at=start, ends_at=end, venue='Camp', area='Pune', price='0', status=Event.Status.APPROVED,
        )

    def payload(self, event_ids):
        key = self.day.isoformat()
        return {
            'start_date': key,
            'days': 1,
            'availability': {key: {'full_day': True}},
            'categories': [],
            'event_ids': event_ids,
        }

    def test_viewer_can_save_and_retrieve_own_itinerary(self):
        event = self.make_event('Gallery tour', 10, 12)
        self.client.force_authenticate(self.viewer)
        saved = self.client.post('/api/viewer/itinerary/', self.payload([event.pk]), format='json')
        retrieved = self.client.get('/api/viewer/itinerary/')

        self.assertEqual(saved.status_code, status.HTTP_201_CREATED)
        self.assertEqual(retrieved.status_code, status.HTTP_200_OK)
        self.assertEqual([item['id'] for item in retrieved.data['events']], [event.pk])
        self.assertEqual(UserItinerary.objects.get(user=self.viewer).items.count(), 1)

    def test_another_viewer_cannot_read_saved_itinerary(self):
        event = self.make_event('Gallery tour', 10, 12)
        self.client.force_authenticate(self.viewer)
        saved = self.client.post('/api/viewer/itinerary/', self.payload([event.pk]), format='json')
        self.assertEqual(saved.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(self.other_viewer)

        response = self.client.get('/api/viewer/itinerary/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data)
        self.assertEqual(UserItinerary.objects.get(user=self.viewer).items.count(), 1)

    def test_overlapping_events_are_rejected(self):
        first = self.make_event('First event', 10, 12)
        second = self.make_event('Second event', 11, 13)
        self.client.force_authenticate(self.viewer)

        response = self.client.post('/api/viewer/itinerary/', self.payload([first.pk, second.pk]), format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('event_ids', response.data)
        self.assertFalse(UserItinerary.objects.filter(user=self.viewer).exists())
