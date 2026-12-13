from django.db import IntegrityError, transaction
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from workspaces.base import WorkspaceSkeletonAPIView
from workspaces.permissions import IsInstructor

from .serializers import InstructorRegisterSerializer
from core.serializers import duplicate_account_fields


class InstructorWorkspaceView(WorkspaceSkeletonAPIView):
    """Instructor API skeleton using the shared workspace response."""
    permission_classes = [IsAuthenticated, IsInstructor]
    workspace_name = 'instructor'
    workspace_message = 'The instructor workspace is ready for future tools.'


class InstructorRegisterView(APIView):
    """POST /api/instructor/register/ - open instructor sign-up.

    Same tight throttle scope as student registration and token login.
    authentication_classes is empty so a stale browser session cookie can
    never trigger a CSRF failure on this public endpoint.
    """
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth'

    def post(self, request):
        serializer = InstructorRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                user = serializer.save()
                token, _ = Token.objects.get_or_create(user=user)
        except IntegrityError:
            conflicts = duplicate_account_fields(serializer.Meta.model,
                                                 serializer.validated_data)
            if conflicts:
                raise ValidationError(conflicts)
            raise
        return Response({
            'token': token.key,
            'user': {
                'id': user.pk,
                'username': user.get_username(),
                'email': user.email,
                'role': user.role,
            },
        }, status=status.HTTP_201_CREATED)
