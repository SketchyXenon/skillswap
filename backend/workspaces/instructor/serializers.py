from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from core.models import (DESCRIPTION_MAX, Program, Skill, SkillOffer,
                         SwapRequest, SwapSession)

User = get_user_model()


class InstructorRegisterSerializer(serializers.ModelSerializer):
    """Open instructor sign-up.

    The instructor ID is stored in the User.student_id column (same
    7-digit school scheme). The role is fixed on the server: it is not a
    field, so a client cannot ask for ADMIN or any other role.
    """

    password = serializers.CharField(
        write_only=True, trim_whitespace=False, style={'input_type': 'password'})
    instructor_id = serializers.RegexField(
        regex=r'^32\d{5}$',
        source='student_id',
        max_length=7,
        error_messages={
            'invalid': 'Instructor ID must be exactly 7 digits starting with 32, '
                       'for example 3200010.'},
        validators=[UniqueValidator(
            queryset=User.objects.all(),
            message='That instructor ID is already registered.')])

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name',
                  'instructor_id']

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(role=User.Role.INSTRUCTOR, **validated_data)
        user.set_password(password)
        user.save()
        return user


# ---------------------------------------------------------------- read models

class UserBriefSerializer(serializers.ModelSerializer):
    """The few user fields an instructor needs to recognise a student."""
    program_code = serializers.CharField(
        source='program.code', read_only=True, default=None)

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'student_id',
                  'program_code']


class InstructorSwapRequestSerializer(serializers.ModelSerializer):
    requester = UserBriefSerializer(read_only=True)
    receiver = UserBriefSerializer(read_only=True)
    # offered_offer belongs to the requester, requested_offer to the receiver.
    requester_skill = serializers.CharField(
        source='offered_offer.skill.name', read_only=True)
    receiver_skill = serializers.CharField(
        source='requested_offer.skill.name', read_only=True)

    class Meta:
        model = SwapRequest
        fields = ['id', 'requester', 'receiver', 'requester_skill',
                  'receiver_skill', 'message', 'status', 'created_at']


class InstructorSessionSerializer(serializers.ModelSerializer):
    teacher = serializers.SerializerMethodField()
    learner = serializers.SerializerMethodField()
    skill = serializers.SerializerMethodField()

    class Meta:
        model = SwapSession
        fields = ['id', 'swap_request', 'direction', 'teacher', 'learner',
                  'skill', 'scheduled_at', 'duration_mins', 'location', 'status']

    def _sides(self, obj):
        swap = obj.swap_request
        if obj.direction == SwapSession.Direction.REQUESTER_TEACHES:
            return swap.requester, swap.receiver, swap.offered_offer.skill
        return swap.receiver, swap.requester, swap.requested_offer.skill

    def get_teacher(self, obj):
        return UserBriefSerializer(self._sides(obj)[0]).data

    def get_learner(self, obj):
        return UserBriefSerializer(self._sides(obj)[1]).data

    def get_skill(self, obj):
        return self._sides(obj)[2].name


class InstructorOfferReadSerializer(serializers.ModelSerializer):
    student = UserBriefSerializer(source='user', read_only=True)
    skill_name = serializers.CharField(source='skill.name', read_only=True)

    class Meta:
        model = SkillOffer
        fields = ['id', 'student', 'skill', 'skill_name', 'level',
                  'description', 'availability', 'is_active']


# --------------------------------------------------------------- write models

class RequestDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(
        choices=[SwapRequest.Status.ACCEPTED, SwapRequest.Status.DECLINED])


class InstructorSkillSerializer(serializers.ModelSerializer):
    """Catalog entry. Skill.program is required by the data model, so the
    instructor picks one of the active programs when adding a skill."""
    program = serializers.PrimaryKeyRelatedField(
        queryset=Program.objects.filter(is_active=True))
    program_code = serializers.CharField(source='program.code', read_only=True)

    class Meta:
        model = Skill
        fields = ['id', 'name', 'category', 'program', 'program_code']


class InstructorOfferSerializer(serializers.Serializer):
    """An instructor uploads a skill offer on behalf of a student."""
    student = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role=User.Role.STUDENT))
    skill = serializers.PrimaryKeyRelatedField(queryset=Skill.objects.all())
    description = serializers.CharField(max_length=DESCRIPTION_MAX)
    level = serializers.ChoiceField(
        choices=SkillOffer.Level.choices, default=SkillOffer.Level.BEGINNER)
    availability = serializers.CharField(
        max_length=120, required=False, allow_blank=True, default='')

    def validate(self, attrs):
        if SkillOffer.objects.filter(
                user=attrs['student'], skill=attrs['skill']).exists():
            raise serializers.ValidationError(
                {'skill': 'This student already offers that skill.'})
        return attrs

    def create(self, validated_data):
        return SkillOffer.objects.create(
            user=validated_data['student'],
            skill=validated_data['skill'],
            description=validated_data['description'],
            level=validated_data['level'],
            availability=validated_data['availability'],
        )