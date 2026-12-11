from django.db import migrations, models


def discard_installation_ids(apps, schema_editor):
    # Firebase Installation IDs cannot be targeted by Admin SDK sends; clients must opt in again for FCM tokens.
    apps.get_model('events', 'PushDevice').objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [('events', '0002_push_devices_likes_reminders')]

    operations = [
        migrations.RenameField(model_name='pushdevice', old_name='fid', new_name='token'),
        migrations.AlterField(
            model_name='pushdevice', name='token',
            field=models.CharField(max_length=4096, unique=True),
        ),
        migrations.RunPython(discard_installation_ids, migrations.RunPython.noop),
    ]
