"""Reusable API skeleton shared by the instructor and admin workspaces."""
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView


class WorkspaceSkeletonAPIView(APIView):
    """Base response for role workspaces; subclasses must set role permissions."""

    permission_classes = [IsAuthenticated]
    workspace_name = ''
    workspace_message = ''

    def get(self, request):
        user = request.user
        return Response({
            'module': self.workspace_name,
            'status': 'skeleton',
            'message': self.workspace_message,
            'user': {
                'id': user.pk,
                'username': user.get_username(),
                'role': getattr(user, 'role', None),
            },
        })
