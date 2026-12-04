"""Cosine similarity matching between skill needs and skill offers."""
from math import sqrt

from django.conf import settings
from django.db import transaction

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
    return dot / (norm_a * norm_b)


def refresh_user_embeddings(user):
    """Generate embeddings for the user's offers and needs that lack one."""
    for offer in user.offers.filter(embedding__isnull=True):
        offer.embedding = embed_text(f"{offer.skill.name} {offer.description}")
        offer.save(update_fields=['embedding'])
    for need in user.needs.filter(embedding__isnull=True):
        need.embedding = embed_text(f"{need.skill.name} {need.description}")
        need.save(update_fields=['embedding'])


@transaction.atomic
def refresh_recommendations(user):
    """Score every active offer from other users against the user's needs.

    Keeps the top RECOMMENDATION_LIMIT pairs in the recommendations cache
    table (update_or_create, so the per user/offer unique constraint holds).
    Embeddings are generated on write; anything still missing one is
    backfilled here (cheap with the local vectorizer, slower with a live API).
    """
    refresh_user_embeddings(user)
    needs = list(user.needs.exclude(embedding__isnull=True))
    offers = list(SkillOffer.objects.filter(is_active=True).exclude(user=user)
                  .select_related('user', 'skill'))
    for offer in offers:
        if offer.embedding is None:
            offer.embedding = embed_text(f"{offer.skill.name} {offer.description}")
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
            user=user, skill_offer=offer, defaults={'similarity_score': score})
    return scored
