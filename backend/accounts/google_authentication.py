"""Firebase token verification and account lookup for Google sign-in."""

import logging

from django.conf import settings
from django.db import IntegrityError, transaction

from events.push import _firebase_app

logger = logging.getLogger(__name__)


def verify_firebase_google_token(id_token):
    """Verify a Google Firebase ID token before using any of its identity claims."""
    if not settings.FIREBASE_PROJECT_ID:
        raise RuntimeError('Firebase project ID is not configured.')
    app = _firebase_app()
    if app is None:
        raise RuntimeError('Firebase Admin credentials are not configured.')

    try:
        from firebase_admin import auth
        claims = auth.verify_id_token(id_token, app=app, check_revoked=True)
    except Exception as exc:
        logger.info('Firebase Google token verification failed: %s', exc.__class__.__name__)
        raise ValueError('Google sign-in token is invalid or expired. Please try again.') from exc

    provider = (claims.get('firebase') or {}).get('sign_in_provider')
    email_claim = claims.get('email')
    email = email_claim.strip().lower() if isinstance(email_claim, str) else ''
    firebase_uid = claims.get('uid')
    if provider != 'google.com' or not email or not firebase_uid or claims.get('email_verified') is not True:
        raise ValueError('Use a verified Google account to sign in.')

    name_claim = claims.get('name')
    name = name_claim.strip() if isinstance(name_claim, str) else ''
    first_name, _, last_name = name.partition(' ')
    return {
        'email': email,
        'firebase_uid': firebase_uid,
        'first_name': first_name[:150],
        'last_name': last_name[:150],
    }


def complete_google_registration(identity, role, organization_name=''):
    """Create a new Google account with the role explicitly selected by the user."""
    from .models import HostProfile, User, ViewerProfile

    if role not in (User.Role.VIEWER, User.Role.HOST):
        raise ValueError('Choose Viewer or Host.')
    organization_name = organization_name.strip()
    if role == User.Role.HOST and not organization_name:
        raise ValueError('Organization name is required for Host accounts.')

    try:
        with transaction.atomic():
            user = User.objects.filter(email__iexact=identity['email']).first()
            if user is None:
                user = User.objects.create_user(
                    email=identity['email'],
                    password=None,
                    first_name=identity['first_name'],
                    last_name=identity['last_name'],
                    role=role,
                )
                if role == User.Role.VIEWER:
                    ViewerProfile.objects.create(user=user)
                else:
                    HostProfile.objects.create(user=user, organization_name=organization_name)
    except IntegrityError:
        # A concurrent first sign-in may have created this verified email.
        user = User.objects.filter(email__iexact=identity['email']).first()
        if user is None:
            raise
    return user
