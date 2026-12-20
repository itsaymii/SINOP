from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone

from .models import (
    DashboardWidget,
    UserProfile,
    UserSettings,
)

User = get_user_model()


def create_admin_user(email, password, full_name='', is_superuser=False):
    """Creates an admin (staff) account with the same starting data as any user."""
    user = User.objects.create_user(
        username=email,
        email=email,
        password=password,
        is_staff=True,
        is_superuser=is_superuser,
    )
    profile = ensure_profile(user, full_name or 'Sinop Admin')
    profile.monthly_budget_goal = None
    profile.save(update_fields=['monthly_budget_goal', 'updated_at'])
    ensure_settings(user)
    for order, (key, title) in enumerate(DEFAULT_WIDGETS, start=1):
        DashboardWidget.objects.get_or_create(
            user=user,
            key=key,
            defaults={'title': title, 'display_order': order, 'is_visible': True},
        )
    return user


def ensure_admin_account(email=None, password=None, full_name=None):
    """Create or promote the main admin account from settings or the given values.

    Called only from the `ensure_admin` management command, never from a request.
    This account is a superuser, so it can add admins and reset their passwords
    from the admin dashboard. Returns None when no admin email or password is
    configured.
    """
    admin_email = (email or getattr(settings, 'ADMIN_EMAIL', '') or '').strip().lower()
    admin_password = password or getattr(settings, 'ADMIN_PASSWORD', '')
    admin_full_name = full_name or getattr(settings, 'ADMIN_FULL_NAME', 'Sinop Admin')

    if not admin_email or not admin_password:
        return None

    user = User.objects.filter(email__iexact=admin_email).first()
    if user is None:
        return create_admin_user(admin_email, admin_password, admin_full_name, is_superuser=True)

    # Always set the password from the environment, so running the command
    # again replaces an old, forgotten or leaked password. It also turns the
    # account back on if it was deactivated.
    user.set_password(admin_password)
    user.is_staff = True
    user.is_superuser = True
    user.is_active = True
    user.save(update_fields=['password', 'is_staff', 'is_superuser', 'is_active'])
    return user

DEFAULT_WIDGETS = [
    ('summary', 'Summary cards'),
    ('transactions', 'Recent transactions'),
    ('budgets', 'Budget tracking'),
    ('analytics', 'Analytics overview'),
    ('goals', 'Savings goals'),
    ('calendar', 'Calendar view'),
]


def first_day_of_month(value=None):
    target = value or timezone.localdate()
    return target.replace(day=1)


def ensure_profile(user, full_name=''):
    profile, _ = UserProfile.objects.get_or_create(
        user=user,
        defaults={'full_name': full_name or user.get_full_name() or user.email or user.username},
    )
    return profile


def ensure_settings(user):
    settings, _ = UserSettings.objects.get_or_create(user=user)
    return settings


def bootstrap_user_data(user, full_name=''):
    profile = ensure_profile(user, full_name)
    ensure_settings(user)

    for order, (key, title) in enumerate(DEFAULT_WIDGETS, start=1):
        DashboardWidget.objects.get_or_create(
            user=user,
            key=key,
            defaults={'title': title, 'display_order': order, 'is_visible': True},
        )

    return profile