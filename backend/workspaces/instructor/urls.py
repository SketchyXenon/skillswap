from django.urls import path

from .views import InstructorWorkspaceView

app_name = 'instructor_module'

urlpatterns = [
    path('', InstructorWorkspaceView.as_view(), name='workspace'),
]
