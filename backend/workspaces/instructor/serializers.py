import hmac

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

User = get_user_model()


class InstructorRegisterSerializer(serializers.ModelSerializer):
    """Instructor sign-up, gated by a shared invite code.

    Field-level validation (unique username/email/student ID, the student ID
    pattern) comes from the User model, so messages match student sign-up.
    The role is fixed on the server: it is not a field, so a client cannot
    ask for ADMIN or any other role.
    """

    password = serializers.CharField(
        write_only=True, trim_whitespace=False, style={'input_type': 'password'})
    invite_code = serializers.CharField(write_only=True, trim_whitespace=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name',
                  'student_id', 'program', 'invite_code']

    def validate_invite_code(self, value):
        expected = getattr(settings, 'INSTRUCTOR_INVITE_CODE', '')
        if not expected:
            raise serializers.ValidationError(
                'Instructor registration is not open right now.')
        # Constant-time comparison so the code cannot be guessed by timing.
        if not hmac.compare_digest(value.encode(), expected.encode()):
            raise serializers.ValidationError('That invite code is not valid.')
        return value

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate_program(self, program):
        if not program.is_active:
            raise serializers.ValidationError('That program is not available.')
        return program

    def create(self, validated_data):
        validated_data.pop('invite_code')
        password = validated_data.pop('password')
        user = User(role=User.Role.INSTRUCTOR, **validated_data)
        user.set_password(password)
        user.save()
        return user
