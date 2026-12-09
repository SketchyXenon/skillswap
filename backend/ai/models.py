"""Audit row for every AI call: cost and failure visibility, no content."""
from django.conf import settings
from django.db import models


class AIRequestLog(models.Model):
    class Feature(models.TextChoices):
        DESCRIPTION_DRAFT = 'description_draft'
        MATCH_EXPLANATION = 'match_explanation'
        SESSION_PLAN = 'session_plan'
        EMBEDDING = 'embedding'

    class Outcome(models.TextChoices):
        SUCCESS = 'success'
        ERROR = 'error'
        UNCONFIGURED = 'unconfigured'
        # Provider unavailable or filtered: the deterministic mock served it.
        MOCK = 'mock'
        # Model flagged the request as outside SkillSwap's scope.
        REFUSED = 'refused'

    # SET_NULL: usage history outlives a deleted account, without identity.
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True,
                             on_delete=models.SET_NULL,
                             related_name='ai_requests')
    feature = models.CharField(max_length=30, choices=Feature.choices)
    outcome = models.CharField(max_length=15, choices=Outcome.choices)
    model = models.CharField(max_length=60, blank=True)
    prompt_tokens = models.PositiveIntegerField(null=True)
    completion_tokens = models.PositiveIntegerField(null=True)
    latency_ms = models.PositiveIntegerField(default=0)
    # Exception class name only: provider error bodies may echo user text.
    error = models.CharField(max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ai_request_logs'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.feature} {self.outcome} @ {self.created_at:%Y-%m-%d %H:%M}'
