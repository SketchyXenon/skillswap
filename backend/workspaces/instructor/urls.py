from django.urls import path

from .views import (InstructorOfferListCreateView, InstructorOverviewView,
                    InstructorRegisterView, InstructorRequestDecisionView,
                    InstructorRequestListView, InstructorSessionListView,
                    InstructorSkillListCreateView, InstructorStudentListView,
                    InstructorWorkspaceView)

app_name = 'instructor_module'

urlpatterns = [
    path('', InstructorWorkspaceView.as_view(), name='workspace'),
    path('register/', InstructorRegisterView.as_view(), name='register'),
    path('overview/', InstructorOverviewView.as_view(), name='overview'),
    path('requests/', InstructorRequestListView.as_view(), name='requests'),
    path('requests/<int:pk>/decision/', InstructorRequestDecisionView.as_view(),
         name='request-decision'),
    path('sessions/', InstructorSessionListView.as_view(), name='sessions'),
    path('students/', InstructorStudentListView.as_view(), name='students'),
    path('skills/', InstructorSkillListCreateView.as_view(), name='skills'),
    path('offers/', InstructorOfferListCreateView.as_view(), name='offers'),
]