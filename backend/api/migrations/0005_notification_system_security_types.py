from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0004_add_feedback_securitylog'),
    ]

    operations = [
        migrations.AlterField(
            model_name='notification',
            name='notification_type',
            field=models.CharField(
                choices=[
                    ('budget', 'Budget Alert'),
                    ('bill', 'Bill Reminder'),
                    ('spending', 'Unusual Spending'),
                    ('goal', 'Goal Update'),
                    ('system', 'System Announcement'),
                    ('security', 'Security Alert'),
                ],
                max_length=20,
            ),
        ),
    ]
