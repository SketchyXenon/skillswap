from django.contrib import admin

from .models import AIRequestLog


@admin.register(AIRequestLog)
class AIRequestLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "feature", "outcome", "model",
                    "prompt_tokens", "completion_tokens", "latency_ms", "error")
    list_filter = ("feature", "outcome", "model")
    # Audit rows are written by the service layer, never by hand.
    readonly_fields = [f.name for f in AIRequestLog._meta.fields]

    def has_add_permission(self, request):
        return False
