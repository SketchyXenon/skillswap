"""Input allowlists for the AI endpoints. Notes are free text but bounded,
and control characters are stripped before they reach a prompt."""
from rest_framework import serializers

from core.models import Skill

NOTES_MAX = 500


class DescriptionDraftSerializer(serializers.Serializer):
    KIND_CHOICES = [('offer', 'offer'), ('need', 'need')]

    kind = serializers.ChoiceField(choices=KIND_CHOICES)
    skill_id = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.select_related('program'), source='skill')
    notes = serializers.CharField(
        max_length=NOTES_MAX, trim_whitespace=True, allow_blank=True,
        required=False, default='')
    level = serializers.ChoiceField(
        choices=[('BEGINNER', 'Beginner'), ('INTERMEDIATE', 'Intermediate'),
                 ('ADVANCED', 'Advanced')], required=False, default='BEGINNER')
