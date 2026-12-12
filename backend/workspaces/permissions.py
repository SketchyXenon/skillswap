from rest_framework.permissions import BasePermission


class HasRole(BasePermission):
    """Allow only authenticated users with the role required by a module."""

    message = 'Your account does not have access to this workspace.'
    required_role = None

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user and user.is_authenticated and
            getattr(user, 'role', None) == self.required_role
        )


class IsInstructor(HasRole):
    required_role = 'INSTRUCTOR'


class IsApplicationAdmin(HasRole):
    required_role = 'ADMIN'
