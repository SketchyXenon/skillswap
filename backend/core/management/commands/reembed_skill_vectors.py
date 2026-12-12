"""Rebuild every stored skill vector with the configured provider."""
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from ai.client import AIError, embed
from core.models import Recommendation, SkillNeed, SkillOffer, User


class Command(BaseCommand):
    help = (
        'Re-embed all skill offers and needs using AI_EMBEDDING_MODEL, then '
        'clear cached recommendations.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--batch-size', type=int, default=50,
            help='Texts sent to the provider per request (default: 50).')

    def handle(self, *args, **options):
        if not settings.AI_API_KEY or not settings.AI_EMBEDDING_MODEL:
            raise CommandError(
                'Set both AI_API_KEY and AI_EMBEDDING_MODEL before re-embedding.')

        batch_size = options['batch_size']
        if batch_size < 1 or batch_size > 200:
            raise CommandError('--batch-size must be between 1 and 200.')

        offers = list(SkillOffer.objects.select_related('skill').order_by('id'))
        needs = list(SkillNeed.objects.select_related('skill').order_by('id'))
        records = [
            ('offer', offer, f'{offer.skill.name} {offer.description or ""}')
            for offer in offers
        ] + [
            ('need', need, f'{need.skill.name} {need.description or ""}')
            for need in needs
        ]

        vectors = []
        try:
            for start in range(0, len(records), batch_size):
                batch = records[start:start + batch_size]
                vectors.extend(embed([text for _, _, text in batch]))
        except AIError as exc:
            raise CommandError(
                'The embedding provider failed; no existing vectors were changed.') from exc

        # Do not update any rows until every provider batch has succeeded.
        for (_, record, _), vector in zip(records, vectors):
            record.embedding = vector

        with transaction.atomic():
            SkillOffer.objects.bulk_update(offers, ['embedding'], batch_size=200)
            SkillNeed.objects.bulk_update(needs, ['embedding'], batch_size=200)
            Recommendation.objects.all().delete()
            User.objects.update(recommendations_generated_at=None)

        self.stdout.write(self.style.SUCCESS(
            f'Re-embedded {len(offers)} offers and {len(needs)} needs; '
            'cleared cached recommendations.'))
