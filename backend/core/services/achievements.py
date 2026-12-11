"""Achievement awarding. Evaluates badge criteria after key events."""
from django.db.models import Q

from ..models import Achievement, Review, Streak, SwapRequest, UserAchievement


def _count_sessions(user):
    # Count completed swaps, not both directional session rows separately.
    return SwapRequest.objects.filter(
        status=SwapRequest.Status.COMPLETED).filter(
        Q(requester=user) | Q(receiver=user)).count()


def _count_five_star_reviews(user):
    return Review.objects.filter(reviewee=user, rating=5).count()


def _count_streak_weeks(user):
    # Users created outside the API (seed_demo, admin) may have no Streak
    # row yet; user.streak would raise RelatedObjectDoesNotExist -> 500.
    streak = Streak.objects.filter(user=user).first()
    return streak.current_count if streak else 0


_METRICS = {
    Achievement.Criteria.SESSIONS_COMPLETED: _count_sessions,
    Achievement.Criteria.STREAK_WEEKS: _count_streak_weeks,
    Achievement.Criteria.FIVE_STAR_REVIEWS: _count_five_star_reviews,
}


def evaluate_achievements(user):
    """Award every badge whose threshold the user now meets. Returns new badges."""
    awarded = []
    for achievement in Achievement.objects.all():
        metric = _METRICS[achievement.criteria](user)
        if metric >= achievement.threshold:
            _, created = UserAchievement.objects.get_or_create(
                user=user, achievement=achievement)
            if created:
                awarded.append(achievement)
    return awarded