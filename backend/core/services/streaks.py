"""Weekly streak maintenance: consecutive weeks with a completed session."""
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from ..models import Streak


def _start_of_week(date):
    # ISO week starts Monday.
    return date - timedelta(days=date.weekday())


@transaction.atomic
def update_streak_for_completed_session(user):
    """Call once per completed session. Returns the updated Streak row.

    Same ISO week as the last activity: no change. Previous week: +1.
    Anything older: reset to 1. The row is locked for update: two sessions
    completing concurrently must not lose an increment (read-modify-write).
    """
    streak, _ = Streak.objects.get_or_create(user=user)
    # Locking re-read bypasses the REPEATABLE READ snapshot (MySQL) and
    # serializes concurrent completions; a no-op on sqlite.
    streak = Streak.objects.select_for_update().get(pk=streak.pk)
    today = timezone.localdate()
    week_start = _start_of_week(today)
    if streak.last_activity_date:
        last_week_start = _start_of_week(streak.last_activity_date)
        if week_start == last_week_start:
            return streak
        if last_week_start == week_start - timedelta(days=7):
            streak.current_count += 1
        else:
            streak.current_count = 1
    else:
        streak.current_count = 1
    streak.longest_count = max(streak.longest_count, streak.current_count)
    streak.last_activity_date = today
    streak.save(update_fields=['current_count', 'longest_count', 'last_activity_date'])
    return streak