from django.contrib import admin
from .models import Event, SupportRequest


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ('title', 'host', 'category', 'starts_at', 'status', 'reviewed_at')
    list_filter = ('status', 'category', 'starts_at')
    search_fields = ('title', 'venue', 'area', 'host__email')
    readonly_fields = ('submitted_at', 'updated_at', 'reviewed_at')


@admin.register(SupportRequest)
class SupportRequestAdmin(admin.ModelAdmin):
    list_display = ('subject', 'host', 'event', 'status', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('subject', 'message', 'host__email')
