"""Explicit serializer allowlists: never bind client input straight to models."""
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers

from .models import (Achievement, Program, Recommendation, Review, Skill,
                     SkillNeed, SkillOffer, Streak, SwapRequest, SwapSession,
                     User)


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

    class Meta:
        model = User
        # 'role' is deliberately not bindable (BOPLA): self-registration
        # always creates a STUDENT. Role changes are an admin action.
        fields = ['username', 'email', 'password', 'student_id',
                  'program', 'year_level', 'bio']

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class UserSerializer(serializers.ModelSerializer):
    program = ProgramSerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'student_id', 'role',
                  'program', 'year_level', 'bio']


class SkillOfferSerializer(serializers.ModelSerializer):
    skill = SkillSerializer(read_only=True)
    skill_id = serializers.PrimaryKeyRelatedField(queryset=Skill.objects.all(), write_only=True, source='skill')
    user = serializers.StringRelatedField(read_only=True)

    class Meta:
        model = SkillOffer
        fields = ['id', 'user', 'skill', 'skill_id', 'description', 'level',
                  'availability', 'is_active']

    def validate_skill_id(self, value):
        # Assignable only to the requesting user (mass assignment guard).
        self.context['skill'] = value
        return value

    def validate(self, attrs):
        user = self.context['request'].user
        skill = attrs.get('skill') or self.instance.skill
        duplicate = SkillOffer.objects.filter(user=user, skill=skill)
        if self.instance:
            duplicate = duplicate.exclude(id=self.instance.id)
        if duplicate.exists():
            raise serializers.ValidationError('You already have an offer for this skill.')
        return attrs


class SkillNeedSerializer(serializers.ModelSerializer):
    skill = SkillSerializer(read_only=True)
    skill_id = serializers.PrimaryKeyRelatedField(queryset=Skill.objects.all(), write_only=True, source='skill')

    class Meta:
        model = SkillNeed
        fields = ['id', 'skill', 'skill_id', 'description']

    def validate(self, attrs):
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
        queryset=SkillOffer.objects.filter(is_active=True), write_only=True)
    offered_offer_id = serializers.PrimaryKeyRelatedField(
        queryset=SkillOffer.objects.all(), write_only=True)

    class Meta:
        model = SwapRequest
        fields = ['requested_offer_id', 'offered_offer_id', 'message']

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
        return SwapRequest.objects.create(
            requester=self.context['request'].user,
            receiver=validated_data['requested_offer_id'].user,
            offered_offer=validated_data['offered_offer_id'],
            requested_offer=validated_data['requested_offer_id'],
            message=validated_data.get('message', ''))


class SwapSessionSerializer(serializers.ModelSerializer):
    direction = serializers.CharField(read_only=True)
    swap_request = SwapRequestSerializer(read_only=True)

    class Meta:
        model = SwapSession
        fields = ['id', 'swap_request', 'direction', 'scheduled_at',
                  'duration_mins', 'location', 'status']
        read_only_fields = ['status']

    def validate_scheduled_at(self, value):
        # A reschedule into the past would instantly make the session stale.
        if value <= timezone.now():
            raise serializers.ValidationError(
                'scheduled_at must be in the future.')
        return value


class ReviewSerializer(serializers.ModelSerializer):
    reviewer = serializers.StringRelatedField(read_only=True)
    reviewee = serializers.StringRelatedField(read_only=True)
    session = serializers.PrimaryKeyRelatedField(
        queryset=SwapSession.objects.select_related('swap_request'))

    class Meta:
        model = Review
        fields = ['id', 'session', 'reviewer', 'reviewee', 'rating', 'comment', 'created_at']
        read_only_fields = ['reviewee']

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError('Rating must be between 1 and 5.')
        return value


class RecommendationSerializer(serializers.ModelSerializer):
    offer = SkillOfferSerializer(source='skill_offer', read_only=True)

    class Meta:
        model = Recommendation
        fields = ['id', 'offer', 'similarity_score', 'generated_at']


class AchievementSerializer(serializers.ModelSerializer):
    earned_at = serializers.SerializerMethodField()

    class Meta:
        model = Achievement
        fields = ['id', 'code', 'name', 'description', 'criteria', 'threshold', 'earned_at']

    def get_earned_at(self, achievement):
        award = getattr(achievement, 'user_award', None)
        return award.earned_at if award else None


class StreakSerializer(serializers.ModelSerializer):
    class Meta:
        model = Streak
        fields = ['current_count', 'longest_count', 'last_activity_date']