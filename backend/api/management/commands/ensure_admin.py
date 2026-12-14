from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from api.services import ensure_admin_account


class Command(BaseCommand):
    help = (
        'Create the Sinop admin account, or reset its password, from the '
        'DJANGO_ADMIN_EMAIL and DJANGO_ADMIN_PASSWORD environment variables.'
    )

    def handle(self, *args, **options):
        if not settings.ADMIN_EMAIL or not settings.ADMIN_PASSWORD:
            if options.get('verbosity', 1) > 0:
                self.stdout.write(
                    'DJANGO_ADMIN_EMAIL or DJANGO_ADMIN_PASSWORD is not set, so no admin account was changed.'
                )
            return

        if len(settings.ADMIN_PASSWORD) < 12:
            raise CommandError('DJANGO_ADMIN_PASSWORD must be at least 12 characters long.')

        # Reject common or easily guessed passwords, the same check sign-up uses.
        try:
            validate_password(settings.ADMIN_PASSWORD)
        except ValidationError as error:
            raise CommandError('DJANGO_ADMIN_PASSWORD is too weak: ' + ' '.join(error.messages)) from error

        user = ensure_admin_account()
        self.stdout.write(self.style.SUCCESS(f'Admin account ready: {user.email}'))
