"""Explicit serializer allowlists: never bind client input straight to models."""
from urllib.parse import urlsplit

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import URLValidator
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.authtoken.models import Token
from rest_framework.validators import UniqueValidator

from .models import (Achievement, PasswordResetToken, Program, Recommendation, Review, Skill,
                     SkillNeed, SkillOffer, Streak, SwapRequest, SwapSession,
                     STUDENT_ID_VALIDATOR, User, YEAR_LEVEL_MAX)
from .services.password_reset import hash_reset_token


def duplicate_account_fields(model, values):
    """Return fields that lost a concurrent account-creation uniqueness race."""
    conflicts = {}
    messages = {
        'username': 'That username is already taken.',
        'email': 'An account with that email is already registered.',
        'student_id': 'That student ID is already registered.',
        'staff_id': 'That staff ID is already registered.',
    }
    for field, message in messages.items():
        value = values.get(field)
        if value and model._default_manager.filter(**{field: value}).exists():
            conflicts[field] = message
    return conflicts


class RejectUnchangedUpdateSerializer(serializers.ModelSerializer):
    """Reject update requests that contain no effective writable changes."""

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is not None:
            changed = any(getattr(self.instance, field, None) != value
                          for field, value in attrs.items())
            if not changed:
                raise serializers.ValidationError({
                    'detail': 'No changes detected. Update at least one field before saving.'})
        return attrs


class ActiveProgramField(serializers.PrimaryKeyRelatedField):
    """Accept stable program codes and legacy numeric IDs at registration."""
    default_error_messages = {
        'does_not_exist': 'Choose a program from the list.',
        'incorrect_type': 'Choose a program from the list.',
    }

    def to_internal_value(self, data):
        queryset = self.get_queryset()
        if isinstance(data, str) and not data.isdecimal():
            try:
                return queryset.get(code=data)
            except Program.DoesNotExist:
                self.fail('does_not_exist', pk_value=data)
        return super().to_internal_value(data)


class ProgramSerializer(serializers.ModelSerializer):
    class Meta:
        model = Program
        fields = ['id', 'code', 'name']


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ['id', 'name', 'category', 'program']


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})
    password_confirm = serializers.CharField(
        write_only=True, style={'input_type': 'password'})
    student_id = serializers.CharField(
        min_length=7, max_length=7, trim_whitespace=True,
        validators=[STUDENT_ID_VALIDATOR, UniqueValidator(
            queryset=User.objects.all(),
            message='That student ID is already registered.')],
        error_messages={'blank': 'Student ID is required.'})
    program = ActiveProgramField(
        queryset=Program.objects.filter(is_active=True))

    class Meta:
        model = User
        # 'role' is deliberately not bindable (BOPLA): self-registration
        # always creates a STUDENT. Role changes are an admin action.
        fields = ['username', 'email', 'password', 'password_confirm', 'student_id',
                  'program', 'year_level', 'bio']
        extra_kwargs = {
            'username': {'min_length': 3,
                         'error_messages': {
                             'min_length': 'Username must be at least 3 characters.'}},
            # Blank must NOT be allowed: with allow_blank DRF skips the
            # format validator entirely and an empty ID would pass.
            'student_id': {'error_messages': {
                'max_length': 'Student ID must be exactly 7 digits, for '
                              'example 3240000.'}},
            # Messages derive from the model constants, so changing
            # YEAR_LEVEL_MAX in models.py updates the wording automatically.
            'year_level': {'error_messages': {
                'min_value': 'Year level must be at least 1.',
                'max_value': f'Year level cannot exceed {YEAR_LEVEL_MAX}.'}},
            'bio': {'max_length': 500, 'error_messages': {
                'max_length': 'Bio cannot exceed 500 characters.'}},
        }

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate(self, attrs):
        if attrs.get('password') != attrs.get('password_confirm'):
            raise serializers.ValidationError({
                'password_confirm': 'Passwords do not match.'})
        attrs.pop('password_confirm')
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)

    def validate_email(self, value):
        return value.strip().casefold()


class PasswordResetConfirmSerializer(serializers.Serializer):
    token = serializers.CharField(min_length=32, max_length=128, trim_whitespace=True)
    new_password = serializers.CharField(
        write_only=True, trim_whitespace=False, min_length=8, max_length=128)
    password_confirm = serializers.CharField(
        write_only=True, trim_whitespace=False, min_length=8, max_length=128)

    default_error_messages = {
        'invalid_token': 'This password reset link is invalid or has expired. Request a new one.',
    }

    def validate(self, attrs):
        if attrs['new_password'] != attrs['password_confirm']:
            raise serializers.ValidationError({
                'password_confirm': 'Passwords do not match.'})

        record = PasswordResetToken.objects.select_related('user').filter(
            token_hash=hash_reset_token(attrs['token']),
            used_at__isnull=True,
            expires_at__gt=timezone.now(),
            user__is_active=True,
        ).first()
        if record is None:
            raise serializers.ValidationError({
                'token': self.error_messages['invalid_token']})

        try:
            validate_password(attrs['new_password'], user=record.user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({
                'new_password': list(exc.messages)}) from exc
        attrs['_reset_record'] = record
        return attrs

    def create(self, validated_data):
        record = validated_data['_reset_record']
        now = timezone.now()
        with transaction.atomic():
            locked = PasswordResetToken.objects.select_for_update().select_related(
                'user').filter(
                    pk=record.pk,
                    used_at__isnull=True,
                    expires_at__gt=now,
                    user__is_active=True,
                ).first()
            if locked is None:
                raise serializers.ValidationError({
                    'token': self.error_messages['invalid_token']})

            user = locked.user
            user.set_password(validated_data['new_password'])
            user.save(update_fields=['password'])
            locked.used_at = now
            locked.save(update_fields=['used_at'])
            PasswordResetToken.objects.filter(
                user=user, used_at__isnull=True).exclude(pk=locked.pk).delete()
            Token.objects.filter(user=user).delete()
            return user


class UserSerializer(RejectUnchangedUpdateSerializer):
    program = ProgramSerializer(read_only=True)
    skills_offered = serializers.ListField(
        child=serializers.CharField(max_length=60, allow_blank=False), max_length=20)
    skills_wanted = serializers.ListField(
        child=serializers.CharField(max_length=60, allow_blank=False), max_length=20)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'student_id', 'staff_id', 'role',
                  'program', 'year_level', 'bio', 'headline', 'location',
                  'timezone', 'skills_offered', 'skills_wanted', 'availability',
                  'socials']
        read_only_fields = ['id', 'username', 'email', 'student_id', 'staff_id', 'role',
                            'program', 'year_level']

    def validate_skills_offered(self, values):
        return self._validate_skill_list(values)

    def validate_skills_wanted(self, values):
        return self._validate_skill_list(values)

    @staticmethod
    def _validate_skill_list(values):
        cleaned = [value.strip() for value in values]
        if any(not value for value in cleaned):
            raise serializers.ValidationError('Enter a skill name.')
        if len({value.casefold() for value in cleaned}) != len(cleaned):
            raise serializers.ValidationError('Remove duplicate skills.')
        return cleaned

    def validate_availability(self, value):
        if not isinstance(value, dict) or set(value) - {'days', 'format'}:
            raise serializers.ValidationError('Choose valid availability options.')
        days = value.get('days', [])
        formats = {'video', 'inperson', 'async'}
        valid_days = {'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'}
        if (not isinstance(days, list) or len(days) > 7 or
                any(not isinstance(day, str) or day not in valid_days for day in days) or
                len(set(days)) != len(days)):
            raise serializers.ValidationError('Choose valid days for your availability.')
        session_format = value.get('format', 'video')
        if not isinstance(session_format, str) or session_format not in formats:
            raise serializers.ValidationError('Choose a valid session format.')
        return {'days': days, 'format': session_format}

    def validate_socials(self, value):
        allowed = {'linkedin', 'github', 'website'}
        if not isinstance(value, dict) or set(value) - allowed:
            raise serializers.ValidationError('Use the LinkedIn, GitHub, or website fields only.')
        cleaned = {}
        for name in allowed:
            url = value.get(name, '')
            if not isinstance(url, str) or len(url) > 300:
                raise serializers.ValidationError('Each link must be 300 characters or fewer.')
            url = url.strip()
            if url:
                try:
                    parts = urlsplit(url)
                    URLValidator(schemes=['https'])(url)
                except (ValueError, DjangoValidationError):
                    raise serializers.ValidationError('Enter a valid HTTPS link.')
                if (parts.scheme.lower() != 'https' or not parts.netloc or
                        parts.username or parts.password):
                    raise serializers.ValidationError('Links must start with https://.')
            cleaned[name] = url
        return cleaned


class SkillOfferSerializer(RejectUnchangedUpdateSerializer):
    skill = SkillSerializer(read_only=True)
    skill_id = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(), write_only=True, source='skill',
        error_messages={'does_not_exist': 'Choose a skill from the list.',
                        'incorrect_type': 'Choose a skill from the list.'})
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = SkillOffer
        fields = ['id', 'user', 'skill', 'skill_id', 'description', 'level',
                  'availability', 'is_active']
        extra_kwargs = {
            'description': {'min_length': 10, 'max_length': 500,
                            'error_messages': {
                                'min_length': 'Describe your offer in at least '
                                              '10 characters so matches can be scored.',
                                'max_length': 'Description cannot exceed 500 characters.'}},
            'availability': {'max_length': 120, 'error_messages': {
                'max_length': 'Availability cannot exceed 120 characters.'}},
        }

    def validate_skill_id(self, value):
        # Assignable only to the requesting user (mass assignment guard).
        self.context['skill'] = value
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        user = self.context['request'].user
        skill = attrs.get('skill') or self.instance.skill
        duplicate = SkillOffer.objects.filter(user=user, skill=skill)
        if self.instance:
            duplicate = duplicate.exclude(id=self.instance.id)
        if duplicate.exists():
            raise serializers.ValidationError('You already have an offer for this skill.')
        return attrs


class SkillNeedSerializer(RejectUnchangedUpdateSerializer):
    skill = SkillSerializer(read_only=True)
    skill_id = serializers.PrimaryKeyRelatedField(
        queryset=Skill.objects.all(), write_only=True, source='skill',
        error_messages={'does_not_exist': 'Choose a skill from the list.',
                        'incorrect_type': 'Choose a skill from the list.'})

    class Meta:
        model = SkillNeed
        fields = ['id', 'skill', 'skill_id', 'description']
        extra_kwargs = {
            # Optional, but when provided it must carry real content: the
            # matcher scores the text, so "please" matches nothing.
            'description': {'min_length': 10, 'max_length': 500,
                            'error_messages': {
                                'min_length': 'Describe what you want to learn in '
                                              'at least 10 characters.',
                                'max_length': 'Description cannot exceed 500 characters.'}},
        }

    def validate(self, attrs):
        attrs = super().validate(attrs)
        user = self.context['request'].user
        skill = attrs.get('skill') or self.instance.skill
        duplicate = SkillNeed.objects.filter(user=user, skill=skill)
        if self.instance:
            duplicate = duplicate.exclude(id=self.instance.id)
        if duplicate.exists():
            raise serializers.ValidationError('You already have a need for this skill.')
        return attrs


class SwapRequestSerializer(serializers.ModelSerializer):
    requester = serializers.StringRelatedField(read_only=True)
    receiver = serializers.StringRelatedField(read_only=True)
    offered_offer = SkillOfferSerializer(read_only=True)
    requested_offer = SkillOfferSerializer(read_only=True)

    class Meta:
        model = SwapRequest
        fields = ['id', 'requester', 'receiver', 'offered_offer',
                  'requested_offer', 'message', 'status', 'created_at']


class SwapRequestCreateSerializer(serializers.ModelSerializer):
    requested_offer_id = serializers.PrimaryKeyRelatedField(
        queryset=SkillOffer.objects.filter(is_active=True), write_only=True,
        error_messages={'does_not_exist': 'Choose an available offer from the list.',
                        'incorrect_type': 'Choose an available offer from the list.'})
    offered_offer_id = serializers.PrimaryKeyRelatedField(
        queryset=SkillOffer.objects.all(), write_only=True,
        error_messages={'does_not_exist': 'Choose one of your offers from the list.',
                        'incorrect_type': 'Choose one of your offers from the list.'})

    class Meta:
        model = SwapRequest
        fields = ['requested_offer_id', 'offered_offer_id', 'message']
        extra_kwargs = {
            'message': {'max_length': 300, 'error_messages': {
                'max_length': 'Message cannot exceed 300 characters.'}},
        }

    def validate_offered_offer_id(self, offer):
        user = self.context['request'].user
        if offer.user != user:
            raise serializers.ValidationError('You can only offer one of your own skill offers.')
        if not offer.is_active:
            raise serializers.ValidationError('That offer is not active.')
        return offer

    def validate_requested_offer_id(self, offer):
        user = self.context['request'].user
        if offer.user == user:
            raise serializers.ValidationError('You cannot request your own offer.')
        pending = SwapRequest.objects.filter(requester=user, requested_offer=offer,
                                             status=SwapRequest.Status.PENDING)
        if pending.exists():
            raise serializers.ValidationError('A pending request for that offer already exists.')
        return offer

    def create(self, validated_data):
        requester = self.context['request'].user
        requested_offer = validated_data['requested_offer_id']
        offered_offer = validated_data['offered_offer_id']
        with transaction.atomic():
            # Serializing creations per requester closes the race between the
            # serializer's early duplicate check and the insert.
            User.objects.select_for_update().get(pk=requester.pk)
            # Validation happens before this transaction. Re-read both offers
            # under locks so a concurrent deactivation or deletion cannot let
            # a request target an offer that is no longer available.
            locked_offers = {
                offer.pk: offer for offer in
                SkillOffer.objects.select_for_update().filter(
                    pk__in={requested_offer.pk, offered_offer.pk}).order_by('pk')
            }
            requested_offer = locked_offers.get(requested_offer.pk)
            offered_offer = locked_offers.get(offered_offer.pk)
            if requested_offer is None or not requested_offer.is_active:
                raise serializers.ValidationError({
                    'requested_offer_id': 'Choose an available offer from the list.'})
            if offered_offer is None or offered_offer.user_id != requester.pk:
                raise serializers.ValidationError({
                    'offered_offer_id': 'Choose one of your offers from the list.'})
            if not offered_offer.is_active:
                raise serializers.ValidationError({
                    'offered_offer_id': 'That offer is not active.'})
            pending_exists = SwapRequest.objects.filter(
                requester=requester,
                requested_offer=requested_offer,
                status=SwapRequest.Status.PENDING,
            ).exists()
            if pending_exists:
                raise serializers.ValidationError(
                    {'requested_offer_id':
                     'A pending request for that offer already exists.'})
            return SwapRequest.objects.create(
                requester=requester,
                receiver=requested_offer.user,
                offered_offer=offered_offer,
                requested_offer=requested_offer,
                message=validated_data.get('message', ''))


class SwapSessionSerializer(RejectUnchangedUpdateSerializer):
    direction = serializers.CharField(read_only=True)
    swap_request = SwapRequestSerializer(read_only=True)

    class Meta:
        model = SwapSession
        fields = ['id', 'swap_request', 'direction', 'scheduled_at',
                  'duration_mins', 'location', 'status']
        read_only_fields = ['status']
        extra_kwargs = {
            'location': {'max_length': 120, 'error_messages': {
                'max_length': 'Location cannot exceed 120 characters.'}},
            'duration_mins': {'error_messages': {
                'min_value': 'Sessions must run at least 15 minutes.',
                'max_value': 'Sessions cannot run longer than 240 minutes.'}},
        }

    def validate_scheduled_at(self, value):
        # A reschedule into the past would instantly make the session stale.
        if value <= timezone.now():
            raise serializers.ValidationError(
                'Choose a session date and time in the future.')
        return value


class ReviewSerializer(serializers.ModelSerializer):
    reviewer = serializers.StringRelatedField(read_only=True)
    reviewee = serializers.StringRelatedField(read_only=True)
    session = serializers.PrimaryKeyRelatedField(
        queryset=SwapSession.objects.select_related('swap_request'),
        error_messages={'does_not_exist': 'Choose a valid session.',
                        'incorrect_type': 'Choose a valid session.'})

    class Meta:
        model = Review
        fields = ['id', 'session', 'reviewer', 'reviewee', 'rating', 'comment', 'created_at']
        read_only_fields = ['reviewee']
        extra_kwargs = {
            'comment': {'max_length': 500, 'error_messages': {
                'max_length': 'Comment cannot exceed 500 characters.'}},
        }

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError('Choose a rating from 1 to 5 stars.')
        return value


class RecommendationSerializer(serializers.ModelSerializer):
    offer = SkillOfferSerializer(source='skill_offer', read_only=True)

    class Meta:
        model = Recommendation
        fields = ['id', 'offer', 'similarity_score', 'generated_at']


class AchievementSerializer(serializers.ModelSerializer):
    earned_at = serializers.SerializerMethodField()
    progress = serializers.IntegerField(read_only=True)

    class Meta:
        model = Achievement
        fields = ['id', 'code', 'name', 'description', 'criteria', 'threshold', 'progress', 'earned_at']

    def get_earned_at(self, achievement):
        award = getattr(achievement, 'user_award', None)
        return award.earned_at if award else None


class StreakSerializer(serializers.ModelSerializer):
    class Meta:
        model = Streak
        fields = ['current_count', 'longest_count', 'last_activity_date']
