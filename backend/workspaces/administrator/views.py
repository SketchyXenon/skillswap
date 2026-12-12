from rest_framework.permissions import IsAuthenticated

from workspaces.base import WorkspaceSkeletonAPIView
from workspaces.permissions import IsApplicationAdmin


class AdminWorkspaceView(WorkspaceSkeletonAPIView):
    """Admin API skeleton using the shared workspace response."""
    permission_classes = [IsAuthenticated, IsApplicationAdmin]
    workspace_name = 'admin'
    workspace_message = 'The admin workspace is ready for future tools.'
