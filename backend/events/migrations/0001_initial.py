import django.core.validators
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = [('accounts', '0001_initial')]
    operations = [
        migrations.CreateModel(name='Event', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('title', models.CharField(max_length=180)), ('description', models.TextField(max_length=5000)),
            ('category', models.CharField(db_index=True, max_length=80)), ('starts_at', models.DateTimeField(db_index=True)),
            ('ends_at', models.DateTimeField(blank=True, null=True)), ('venue', models.CharField(max_length=180)),
            ('area', models.CharField(db_index=True, max_length=120)), ('address', models.CharField(blank=True, max_length=300)),
            ('price', models.DecimalField(decimal_places=2, max_digits=9, validators=[django.core.validators.MinValueValidator(0)])),
            ('poster', models.ImageField(blank=True, upload_to='event-posters/', validators=[django.core.validators.FileExtensionValidator(['jpg','jpeg','png','webp'])])),
            ('registration_url', models.URLField(blank=True)),
            ('status', models.CharField(choices=[('pending','Pending verification'),('approved','Approved'),('rejected','Rejected')], db_index=True, default='pending', max_length=12)),
            ('admin_remark', models.TextField(blank=True)), ('submitted_at', models.DateTimeField(auto_now_add=True)),
            ('updated_at', models.DateTimeField(auto_now=True)), ('reviewed_at', models.DateTimeField(blank=True, null=True)),
            ('host', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='hosted_events', to=settings.AUTH_USER_MODEL)),
        ], options={'ordering': ('starts_at',)}),
        migrations.AddIndex(model_name='event', index=models.Index(fields=['host','status'], name='evt_host_status_idx')),
        migrations.AddIndex(model_name='event', index=models.Index(fields=['status','starts_at'], name='evt_status_start_idx')),
        migrations.CreateModel(name='SupportRequest', fields=[
            ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
            ('subject', models.CharField(max_length=160)), ('message', models.TextField(max_length=5000)),
            ('status', models.CharField(choices=[('open','Open'),('in_progress','In progress'),('resolved','Resolved')], default='open', max_length=16)),
            ('created_at', models.DateTimeField(auto_now_add=True)),
            ('event', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='support_requests', to='events.event')),
            ('host', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='support_requests', to=settings.AUTH_USER_MODEL)),
        ], options={'ordering': ('-created_at',)}),
    ]
