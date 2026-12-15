"""Explicitly allowlisted serializers for administrator record management."""
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import serializers

from core.models import (Achievement, Program, Review, Skill, SkillNeed,
                         SkillOffer, SwapRequest, SwapSession, User,
                         YEAR_LEVEL_MAX)
from core.serializers import ProgramSerializer, SkillSerializer


class RejectUnchangedUpdateMixin:
    """Reject PATCH/PUT payloads that produce no persisted field changes."""

    def reject_unchanged(self, attrs):
        if self.instance is not None:
            changed = any(getattr(self.instance, field, None) != value
                          for field, value in attrs.items())
            if not changed:
                raise serializers.ValidationError(
                    {'detail': 'No changes detected. Update at least one field before saving.'})
        return attrs

    def validate(self, attrs):
        return self.reject_unchanged(super().validate(attrs))


class AdminProgramSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    class Meta:
        model = Program
        fields = ['id', 'code', 'name', 'is_active']


class AdminSkillSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    program = ProgramSerializer(read_only=True)
    program_id = serializers.PrimaryKeyRelatedField(
        source='program', queryset=Program.objects.all(), write_only=True)

    class Meta:
        model = Skill
        fields = ['id', 'name', 'category', 'program', 'program_id']


class AdminUserSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    username = serializers.CharField(max_length=150, required=False, trim_whitespace=True)
    email = serializers.EmailField(required=False, trim_whitespace=True)
    role = serializers.ChoiceField(choices=User.Role.choices, required=False)
    program = ProgramSerializer(read_only=True)
    program_id = serializers.PrimaryKeyRelatedField(
        source='program', queryset=Program.objects.all(), write_only=True,
        required=False)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name',
                  'student_id', 'staff_id', 'role', 'is_active', 'program', 'program_id',
                  'year_level']
        read_only_fields = ['id', 'student_id', 'staff_id']

    def validate_username(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('Username cannot be blank.')
        duplicates = User.objects.filter(username__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError('That username is already taken.')
        return value

    def validate_email(self, value):
        value = value.strip()
        duplicates = User.objects.filter(email__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError(
                'An account with that email is already registered.')
        return value

    def validate_year_level(self, value):
        if value is not None and not 1 <= value <= YEAR_LEVEL_MAX:
            raise serializers.ValidationError(
                f'Year level must be between 1 and {YEAR_LEVEL_MAX}.')
        return value

    def validate(self, attrs):
        instance = self.instance
        if instance and instance.pk == self.context['request'].user.pk:
            if attrs.get('role', instance.role) != instance.role:
                raise serializers.ValidationError(
                    {'role': 'You cannot change your own administrator role.'})
            if attrs.get('is_active', instance.is_active) is False:
                raise serializers.ValidationError(
                    {'is_active': 'You cannot deactivate your own account.'})
        if instance and instance.role == User.Role.ADMIN and instance.is_active:
            removing_admin = (attrs.get('role', instance.role) != User.Role.ADMIN or
                              attrs.get('is_active', instance.is_active) is False)
            if removing_admin and not User.objects.filter(
                    role=User.Role.ADMIN, is_active=True).exclude(pk=instance.pk).exists():
                raise serializers.ValidationError(
                    {'role': 'Keep at least one active administrator account.'})
        if instance:
            target_role = attrs.get('role', instance.role)
            if target_role != instance.role:
                identity = (instance.student_id if instance.role == User.Role.STUDENT
                            else instance.staff_id)
                if not identity:
                    raise serializers.ValidationError({
                        'role': 'This account needs an identity number before its role can change.'})
                if target_role == User.Role.STUDENT:
                    try:
                        User._meta.get_field('student_id').run_validators(identity)
                    except DjangoValidationError as exc:
                        raise serializers.ValidationError({
                            'role': 'This staff ID cannot be used as a student ID. Assign a valid student ID first.'
                        }) from exc
                    attrs['student_id'] = identity
                    attrs['staff_id'] = None
                else:
                    attrs['student_id'] = None
                    attrs['staff_id'] = identity
        return self.reject_unchanged(attrs)


class AdminOfferSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)
    skill = SkillSerializer(read_only=True)

    class Meta:
        model = SkillOffer
        fields = ['id', 'user', 'skill', 'description', 'level', 'availability', 'is_active']
        read_only_fields = ['id', 'user', 'skill']
        extra_kwargs = {
            'description': {'min_length': 10, 'max_length': 500},
            'availability': {'max_length': 120},
        }


class AdminNeedSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)
    user_name = serializers.SerializerMethodField()
    username = serializers.CharField(source='user.username', read_only=True)
    skill = SkillSerializer(read_only=True)
    user_id = serializers.PrimaryKeyRelatedField(
        source='user', queryset=User.objects.exclude(role=User.Role.ADMIN),
        required=False)
    skill_id = serializers.PrimaryKeyRelatedField(
        source='skill', queryset=Skill.objects.all(), required=False)

    class Meta:
        model = SkillNeed
        fields = ['id', 'user', 'user_name', 'username', 'user_id',
                  'skill', 'skill_id', 'description']
        read_only_fields = ['id', 'user', 'skill']
        extra_kwargs = {'description': {'max_length': 500}}

    def validate_description(self, value):
        if value and len(value.strip()) < 10:
            raise serializers.ValidationError(
                'Describe the learning goal in at least 10 characters, or leave it empty.')
        return value

    def get_user_name(self, obj):
        return ' '.join(part for part in (obj.user.first_name, obj.user.last_name)
                        if part).strip()

    def validate(self, attrs):
        attrs = self.reject_unchanged(attrs)
        if self.instance:
            user = attrs.get('user', self.instance.user)
            skill = attrs.get('skill', self.instance.skill)
            duplicate = SkillNeed.objects.filter(user=user, skill=skill).exclude(
                pk=self.instance.pk)
            if duplicate.exists():
                raise serializers.ValidationError({
                    'skill_id': 'That student already has a need for this skill.'})
        return attrs


class AdminReviewSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    reviewer = serializers.StringRelatedField(read_only=True)
    reviewee = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = Review
        fields = ['id', 'reviewer', 'reviewee', 'rating', 'comment', 'created_at']
        read_only_fields = ['id', 'reviewer', 'reviewee', 'created_at']
        extra_kwargs = {'comment': {'max_length': 500}}


class AdminSwapRequestSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    requester = serializers.StringRelatedField(read_only=True)
    receiver = serializers.StringRelatedField(read_only=True)
    offered_skill = serializers.CharField(source='offered_offer.skill.name', read_only=True)
    requested_skill = serializers.CharField(source='requested_offer.skill.name', read_only=True)

    class Meta:
        model = SwapRequest
        fields = ['id', 'requester', 'receiver', 'offered_skill', 'requested_skill',
                  'message', 'status', 'created_at']
        read_only_fields = ['id', 'requester', 'receiver', 'offered_skill',
                            'requested_skill', 'created_at']
        extra_kwargs = {'message': {'max_length': 300}}


class AdminSessionSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    requester = serializers.CharField(source='swap_request.requester', read_only=True)
    receiver = serializers.CharField(source='swap_request.receiver', read_only=True)
    swap_status = serializers.CharField(source='swap_request.status', read_only=True)

    class Meta:
        model = SwapSession
        fields = ['id', 'requester', 'receiver', 'swap_status', 'direction',
                  'scheduled_at', 'duration_mins', 'location', 'status']
        read_only_fields = ['id', 'requester', 'receiver', 'swap_status',
                            'direction']
        extra_kwargs = {'location': {'max_length': 120}}

    def validate_scheduled_at(self, value):
        if (self.instance and
                value.replace(second=0, microsecond=0) ==
                self.instance.scheduled_at.replace(second=0, microsecond=0)):
            return value
        if value <= timezone.now():
            raise serializers.ValidationError('Choose a session date and time in the future.')
        return value

    def validate(self, attrs):
        if self.instance and self.instance.status != SwapSession.Status.SCHEDULED:
            raise serializers.ValidationError('Only scheduled sessions can be edited.')
        scheduled_at = attrs.get('scheduled_at', getattr(self.instance, 'scheduled_at', None))
        scheduled_changed = (
            self.instance is None or
            scheduled_at.replace(second=0, microsecond=0) !=
            self.instance.scheduled_at.replace(second=0, microsecond=0))
        completing_existing_session = (
            self.instance is not None and not scheduled_changed and
            attrs.get('status', self.instance.status) == SwapSession.Status.DONE)
        if (scheduled_at is not None and scheduled_at <= timezone.now() and
                not completing_existing_session):
            raise serializers.ValidationError(
                {'scheduled_at': 'Choose a session date and time in the future.'})
        duration = attrs.get('duration_mins', getattr(self.instance, 'duration_mins', None))
        if duration is not None and not 15 <= duration <= 240:
            raise serializers.ValidationError(
                {'duration_mins': 'Duration must be between 15 and 240 minutes.'})
        return self.reject_unchanged(attrs)


class AdminAchievementSerializer(RejectUnchangedUpdateMixin, serializers.ModelSerializer):
    class Meta:
        model = Achievement
        fields = ['id', 'code', 'name', 'description', 'criteria', 'threshold']
