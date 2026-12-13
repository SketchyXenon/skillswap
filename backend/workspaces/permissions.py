from rest_framework.permissions import BasePermission

ROLE_INSTRUCTOR = 'INSTRUCTOR'
ROLE_ADMIN = 'ADMIN'

ROLE_INSTRUCTOR = 'INSTRUCTOR'
ROLE_ADMIN = 'ADMIN'


class HasRole(BasePermission):
    """Allow only authenticated users with the role required by a module."""

    message = 'Your account does not have access to this workspace.'
    required_role = None

    def has_permission(self, request, view):
        # A subclass that forgets to set required_role must deny, never allow.
        if self.required_role is None:
            return False
        # A subclass that forgets to set required_role must deny, never allow.
        if self.required_role is None:
            return False
        user = request.user
        return bool(
            user and user.is_authenticated and
            getattr(user, 'role', None) == self.required_role
        )


class IsInstructor(HasRole):
    required_role = ROLE_INSTRUCTOR
    required_role = ROLE_INSTRUCTOR


class IsApplicationAdmin(HasRole):
    required_role = ROLE_ADMIN