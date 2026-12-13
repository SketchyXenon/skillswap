from django.urls import path

from .views import InstructorRegisterView, InstructorWorkspaceView

app_name = 'instructor_module'

urlpatterns = [
    path('', InstructorWorkspaceView.as_view(), name='workspace'),
    path('register/', InstructorRegisterView.as_view(), name='register'),
]