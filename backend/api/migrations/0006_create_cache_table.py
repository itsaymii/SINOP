from django.core.management import call_command
from django.db import migrations


def create_cache_table(apps, schema_editor):
    # The login limits are kept in the database cache table (CACHES in
    # settings.py). Creating it here means `python manage.py migrate` alone sets
    # up everything, so login never fails with "no such table: sinop_cache".
    # createcachetable does nothing if the table already exists.
    call_command('createcachetable', database=schema_editor.connection.alias, verbosity=0)


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0005_notification_system_security_types'),
    ]

    operations = [
        migrations.RunPython(create_cache_table, migrations.RunPython.noop),
    ]
