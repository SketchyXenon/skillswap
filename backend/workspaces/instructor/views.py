from rest_framework.permissions import IsAuthenticated

from workspaces.base import WorkspaceSkeletonAPIView
from workspaces.permissions import IsInstructor


class InstructorWorkspaceView(WorkspaceSkeletonAPIView):
    """Instructor API skeleton using the shared workspace response."""
    permission_classes = [IsAuthenticated, IsInstructor]
    workspace_name = 'instructor'
    workspace_message = 'The instructor workspace is ready for future tools.'
