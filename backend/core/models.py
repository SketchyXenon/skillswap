"""
SkillSwap data model. Mirrors the ERD: 12 tables, explicit db_table names.
Arrows run parent to child; the child holds the foreign key.

Strict validation lives here at the model level so every write path
(registration API, admin, seed command, shell) is held to the same rules.
"""
from django.contrib.auth.models import AbstractUser, UserManager
from django.core.validators import (MaxValueValidator, MinValueValidator,
                                    RegexValidator)
from django.db import models

# School scheme: seven digits, school code 32 first, e.g. 3240000.
STUDENT_ID_VALIDATOR = RegexValidator(
    regex=r'^32\d{5}$',
    message='Student ID must be exactly 7 digits starting with 32, '
            'for example 3240000.')

# All adjustable limits live here; change a value and the API messages,
# tests and docs follow the same constant.
DESCRIPTION_MAX = 500
MESSAGE_MAX = 300
BIO_MAX = 500
SESSION_MIN_MINS = 15
SESSION_MAX_MINS = 240
YEAR_LEVEL_MAX = 4


class RoleAwareUserManager(UserManager):
    """Translate legacy staff identity input to the role-specific field."""

    def _create_user(self, username, email, password, **extra_fields):
        role = extra_fields.get('role', 'STUDENT')
        if role in {'INSTRUCTOR', 'ADMIN'} and extra_fields.get('student_id'):
            if not extra_fields.get('staff_id'):
                extra_fields['staff_id'] = extra_fields['student_id']
            extra_fields['student_id'] = None
        return super()._create_user(username, email, password, **extra_fields)


class Program(models.Model):
    code = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'programs'

    def __str__(self):
        return self.code


class User(AbstractUser):
    class Role(models.TextChoices):
        STUDENT = 'STUDENT'
        INSTRUCTOR = 'INSTRUCTOR'
        ADMIN = 'ADMIN'

    REQUIRED_FIELDS = ['email', 'student_id']

    # Unique messages live on the model fields: DRF copies them into the
    # auto UniqueValidators, so API and admin show the same precise wording.
    username = models.CharField(
        max_length=150, unique=True,
        error_messages={'unique': 'That username is already taken.'})
    email = models.EmailField(
        unique=True,
        error_messages={'unique': 'An account with that email is already registered.'})
    student_id = models.CharField(
        max_length=7, unique=True, null=True, blank=True,
        validators=[STUDENT_ID_VALIDATOR],
        error_messages={'unique': 'That student ID is already registered.'})
    staff_id = models.CharField(max_length=20, unique=True, null=True, blank=True)
    role = models.CharField(max_length=12, choices=Role.choices, default=Role.STUDENT)
    program = models.ForeignKey(
    Program, on_delete=models.PROTECT, related_name='users',
    null=True, blank=True)
    year_level = models.PositiveSmallIntegerField(
        null=True, blank=True,
        validators=[MinValueValidator(1, 'Year level must be at least 1.'),
                    MaxValueValidator(YEAR_LEVEL_MAX,
                                      f'Year level cannot exceed {YEAR_LEVEL_MAX}.')])
    bio = models.TextField(blank=True, max_length=BIO_MAX)
    headline = models.CharField(max_length=120, blank=True)
    location = models.CharField(max_length=120, blank=True)
    timezone = models.CharField(max_length=64, blank=True)
    skills_offered = models.JSONField(default=list, blank=True)
    skills_wanted = models.JSONField(default=list, blank=True)
    availability = models.JSONField(
        default=dict, blank=True,
    )
    socials = models.JSONField(default=dict, blank=True)
    recommendations_generated_at = models.DateTimeField(null=True, blank=True)

    objects = RoleAwareUserManager()

    class Meta:
        db_table = 'users'
        constraints = [models.CheckConstraint(
            condition=(
                models.Q(role='STUDENT', staff_id__isnull=True,
                         student_id__isnull=False) |
                models.Q(role__in=['INSTRUCTOR', 'ADMIN'],
                         staff_id__isnull=False, student_id__isnull=True)),
            name='user_role_identity_id_consistent',
        )]

    def __str__(self):
        return f"{self.username} ({self.student_id})"


class PasswordResetToken(models.Model):
    """Single-use password reset credential; the raw token is never stored."""

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name='password_reset_tokens')
    token_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'password_reset_tokens'
        indexes = [models.Index(fields=['user', 'expires_at'])]

    def __str__(self):
        return f"Password reset for user {self.user_id}"


class Skill(models.Model):
    name = models.CharField(max_length=100, unique=True)
    category = models.CharField(max_length=60, blank=True)
    program = models.ForeignKey(Program, on_delete=models.PROTECT, related_name='skills')

    class Meta:
        db_table = 'skills'

    def __str__(self):
        return self.name


class SkillOffer(models.Model):  # what a student can teach
    class Level(models.TextChoices):
        BEGINNER = 'BEGINNER'
        INTERMEDIATE = 'INTERMEDIATE'
        ADVANCED = 'ADVANCED'

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='offers')
    skill = models.ForeignKey(Skill, on_delete=models.PROTECT, related_name='offers')
    description = models.TextField(max_length=DESCRIPTION_MAX)
    level = models.CharField(max_length=12, choices=Level.choices, default=Level.BEGINNER)
    availability = models.CharField(max_length=120, blank=True)
    embedding = models.JSONField(null=True, blank=True)  # AI text embedding
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'skill_offers'
        constraints = [models.UniqueConstraint(fields=['user', 'skill'], name='uniq_offer_user_skill')]

    def __str__(self):
        return f"{self.user} teaches {self.skill}"


class SkillNeed(models.Model):  # what a student wants to learn
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='needs')
    skill = models.ForeignKey(Skill, on_delete=models.PROTECT, related_name='needs')
    description = models.TextField(blank=True, max_length=DESCRIPTION_MAX)
    embedding = models.JSONField(null=True, blank=True)

    class Meta:
        db_table = 'skill_needs'
        constraints = [models.UniqueConstraint(fields=['user', 'skill'], name='uniq_need_user_skill')]

    def __str__(self):
        return f"{self.user} needs {self.skill}"


class SwapRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = 'PENDING'
        ACCEPTED = 'ACCEPTED'
        DECLINED = 'DECLINED'
        CANCELLED = 'CANCELLED'
        COMPLETED = 'COMPLETED'

    requester = models.ForeignKey(User, on_delete=models.PROTECT, related_name='sent_requests')
    receiver = models.ForeignKey(User, on_delete=models.PROTECT, related_name='received_requests')
    offered_offer = models.ForeignKey(SkillOffer, on_delete=models.PROTECT, related_name='offered_in')
    requested_offer = models.ForeignKey(SkillOffer, on_delete=models.PROTECT, related_name='requested_in')
    message = models.TextField(blank=True, max_length=MESSAGE_MAX)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'swap_requests'

    def __str__(self):
        return f"{self.requester} -> {self.receiver} ({self.status})"


class SwapSession(models.Model):  # one swap = two sessions, one per direction
    class Direction(models.TextChoices):
        REQUESTER_TEACHES = 'REQUESTER_TEACHES'
        RECEIVER_TEACHES = 'RECEIVER_TEACHES'

    class Status(models.TextChoices):
        SCHEDULED = 'SCHEDULED'
        DONE = 'DONE'
        CANCELLED = 'CANCELLED'

    swap_request = models.ForeignKey(SwapRequest, on_delete=models.CASCADE, related_name='sessions')
    direction = models.CharField(max_length=20, choices=Direction.choices)
    scheduled_at = models.DateTimeField()
    duration_mins = models.PositiveSmallIntegerField(
        default=60,
        validators=[MinValueValidator(SESSION_MIN_MINS,
                                      f'Duration must be at least {SESSION_MIN_MINS} minutes.'),
                    MaxValueValidator(SESSION_MAX_MINS,
                                      f'Duration cannot exceed {SESSION_MAX_MINS} minutes.')])
    location = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.SCHEDULED)

    class Meta:
        db_table = 'sessions'

    def participants(self):
        return [self.swap_request.requester, self.swap_request.receiver]

    def participants_ids(self):
        return [self.swap_request.requester_id, self.swap_request.receiver_id]

    def other_participant(self, user):
        return self.swap_request.receiver if \
            user.id == self.swap_request.requester_id else self.swap_request.requester

    def __str__(self):
        return f"{self.swap_request_id} {self.direction} @ {self.scheduled_at:%Y-%m-%d %H:%M}"


class Review(models.Model):
    session = models.ForeignKey(SwapSession, on_delete=models.CASCADE, related_name='reviews')
    reviewer = models.ForeignKey(User, on_delete=models.PROTECT, related_name='reviews_written')
    reviewee = models.ForeignKey(User, on_delete=models.PROTECT, related_name='reviews_received')
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField(blank=True, max_length=DESCRIPTION_MAX)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'reviews'
        constraints = [models.UniqueConstraint(fields=['session', 'reviewer'], name='uniq_review_per_session')]

    def __str__(self):
        return f"{self.reviewer} rated {self.reviewee} {self.rating}/5"


class Recommendation(models.Model):  # cached cosine-similarity matches
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='recommendations')
    skill_offer = models.ForeignKey(SkillOffer, on_delete=models.CASCADE, related_name='recommendations')
    similarity_score = models.FloatField()
    generated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'recommendations'
        constraints = [models.UniqueConstraint(fields=['user', 'skill_offer'], name='uniq_recommendation')]

    def __str__(self):
        return f"{self.user} <- {self.skill_offer} ({self.similarity_score:.2f})"


class Achievement(models.Model):  # badge catalog
    class Criteria(models.TextChoices):
        SESSIONS_COMPLETED = 'SESSIONS_COMPLETED'
        STREAK_WEEKS = 'STREAK_WEEKS'
        FIVE_STAR_REVIEWS = 'FIVE_STAR_REVIEWS'

    code = models.SlugField(max_length=50, unique=True)
    name = models.CharField(max_length=100)
    description = models.TextField()
    criteria = models.CharField(max_length=20, choices=Criteria.choices)
    # A zero threshold would award the badge to everyone immediately.
    threshold = models.PositiveIntegerField(validators=[MinValueValidator(1)])

    class Meta:
        db_table = 'achievements'

    def __str__(self):
        return self.name


class UserAchievement(models.Model):  # badge earned by a user
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='user_achievements')
    achievement = models.ForeignKey(Achievement, on_delete=models.CASCADE, related_name='awards')
    earned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'user_achievements'
        constraints = [models.UniqueConstraint(fields=['user', 'achievement'], name='uniq_user_achievement')]

    def __str__(self):
        return f"{self.user} earned {self.achievement}"


class Streak(models.Model):  # consecutive weeks with at least one completed session
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='streak')
    current_count = models.PositiveIntegerField(default=0)
    longest_count = models.PositiveIntegerField(default=0)
    last_activity_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = 'streaks'

    def __str__(self):
        return f"{self.user}: {self.current_count} weeks"
