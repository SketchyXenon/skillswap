"""Cosine similarity matching between skill needs and skill offers."""
from datetime import timedelta
from math import sqrt

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from ..models import Recommendation, SkillOffer
from .embeddings import embed_text


def cosine_similarity(vec_a, vec_b):
    """Cosine of the angle between two vectors, 0.0 when either is empty."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b))
    norm_a = sqrt(sum(a * a for a in vec_a))
    norm_b = sqrt(sum(b * b for b in vec_b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    # Embeddings should be finite normalized vectors, but malformed legacy
    # data must not leak NaN or out-of-range scores into the recommendation API.
    score = dot / (norm_a * norm_b)
    return max(0.0, min(1.0, score))


def _offer_text(offer):
    skill = offer.skill
    return (f'Skill: {skill.name}. Category: {skill.category or "unspecified"}. '
            f'Teaching level: {offer.get_level_display()}. '
            f'Description: {offer.description or ""}')


def _need_text(need):
    return (f'Learning goal: {need.skill.name}. '
            f'Category: {need.skill.category or "unspecified"}. '
            f'Description: {need.description or ""}')


def recommendations_stale(user):
    """True when the cached recommendations may be recomputed.

    Freshness is a TTL on the newest generated_at: recomputation is a
    write-heavy operation, so reads serve the cache until it expires. The
    cache is also stale when it references deactivated offers (pruning
    happens during refresh). A user with no cache row is always stale.
    """
    cached = Recommendation.objects.filter(user=user)
    newest = cached.order_by('-generated_at').first()
    refreshed_at = (user.recommendations_generated_at or
                    (newest.generated_at if newest else None))
    if refreshed_at is None:
        return True
    if cached.exclude(skill_offer__is_active=True).exists():
        return True
    age = timezone.now() - refreshed_at
    return age > timedelta(seconds=settings.RECOMMENDATION_REFRESH_TTL)


def refresh_user_embeddings(user):
    """Generate embeddings for the user's offers and needs that lack one."""
    for offer in user.offers.filter(embedding__isnull=True):
        offer.embedding = embed_text(_offer_text(offer))
        offer.save(update_fields=['embedding'])
    for need in user.needs.filter(embedding__isnull=True):
        need.embedding = embed_text(_need_text(need))
        need.save(update_fields=['embedding'])


@transaction.atomic
def refresh_recommendations(user):
    """Score every active offer from other users against the user's needs.

    Keeps the top RECOMMENDATION_LIMIT pairs in the recommendations cache
    table (update_or_create, so the per user/offer unique constraint holds)
    and prunes rows that fell out (inactive offers, stale matches), so the
    cache never serves dead offers. Embeddings are generated on write;
    anything still missing one is backfilled here (cheap with the local
    vectorizer, slower with a live API).
    """
    refresh_user_embeddings(user)
    needs = list(user.needs.exclude(embedding__isnull=True))
    if not needs:
        # Nothing to score: backfilling every other user's offers would be
        # wasted work, and an empty feed is the honest result.
        Recommendation.objects.filter(user=user).delete()
        user.recommendations_generated_at = timezone.now()
        user.save(update_fields=['recommendations_generated_at'])
        return []
    offers = list(SkillOffer.objects.filter(is_active=True).exclude(user=user)
                  .select_related('user', 'skill'))
    for offer in offers:
        if offer.embedding is None:
            offer.embedding = embed_text(_offer_text(offer))
            offer.save(update_fields=['embedding'])
    scored = []
    for offer in offers:
        best = max((cosine_similarity(need.embedding, offer.embedding) for need in needs),
                   default=0.0)
        if best > 0:
            scored.append((best, offer))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    scored = scored[:settings.RECOMMENDATION_LIMIT]
    for score, offer in scored:
        Recommendation.objects.update_or_create(
            user=user, skill_offer=offer,
            # generated_at is auto_now_add: it must be set explicitly here or
            # the staleness check would treat a refreshed cache as stale
            # forever and recompute on every read.
            defaults={'similarity_score': score, 'generated_at': timezone.now()})
    kept = {offer.id for _, offer in scored}
    Recommendation.objects.filter(user=user).exclude(
        skill_offer_id__in=kept).delete()
    user.recommendations_generated_at = timezone.now()
    user.save(update_fields=['recommendations_generated_at'])
    return scored
