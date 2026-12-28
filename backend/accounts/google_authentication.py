"""Firebase token verification and account lookup for Google sign-in."""

import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction

from events.push import _firebase_app

logger = logging.getLogger(__name__)


def authenticate_firebase_google_token(id_token):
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

    User = get_user_model()
    try:
        with transaction.atomic():
            # A Google provider token with Firebase's verified-email claim proves
            # control of this email, so an existing email account can keep its role.
            user = User.objects.filter(email__iexact=email).first()
            if user is None:
                name_claim = claims.get('name')
                name = name_claim.strip() if isinstance(name_claim, str) else ''
                first_name, _, last_name = name.partition(' ')
                user = User.objects.create_user(
                    email=email,
                    password=None,
                    first_name=first_name[:150],
                    last_name=last_name[:150],
                    role=User.Role.VIEWER,
                )
                from .models import ViewerProfile
                ViewerProfile.objects.get_or_create(user=user)
    except IntegrityError:
        # A concurrent first sign-in may have created this verified email.
        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            raise
    return user
