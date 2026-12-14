from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework import exceptions
from rest_framework.authentication import TokenAuthentication
from rest_framework.authtoken.models import Token


def token_is_expired(token):
    lifetime = timedelta(days=settings.AUTH_TOKEN_LIFETIME_DAYS)
    return token.created < timezone.now() - lifetime


def issue_token(user):
    """Returns the user's login token, replacing it first if it has expired."""
    token, created = Token.objects.get_or_create(user=user)
    if not created and token_is_expired(token):
        token.delete()
        token = Token.objects.create(user=user)
    return token


class ExpiringTokenAuthentication(TokenAuthentication):
    """Token login that stops working AUTH_TOKEN_LIFETIME_DAYS after sign-in.

    A stolen token is then useful for a limited time, not forever.
    """

    def authenticate_credentials(self, key):
        user, token = super().authenticate_credentials(key)
        if token_is_expired(token):
            token.delete()
            raise exceptions.AuthenticationFailed('Your session has expired. Please log in again.')
        return user, token
