from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

User = get_user_model()


class InstructorRegisterSerializer(serializers.ModelSerializer):
    """Open instructor sign-up.

    Field-level validation (unique username/email/student ID, the student ID
    pattern) comes from the User model, so messages match student sign-up.
    The role is fixed on the server: it is not a field, so a client cannot
    ask for ADMIN or any other role.
    """

    password = serializers.CharField(
        write_only=True, trim_whitespace=False, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name',
                  'student_id', 'program']

    def validate_password(self, value):
        validate_password(value)
        return value

    def validate_program(self, program):
        if not program.is_active:
            raise serializers.ValidationError('That program is not available.')
        return program

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(role=User.Role.INSTRUCTOR, **validated_data)
        user.set_password(password)
        user.save()
        return user
