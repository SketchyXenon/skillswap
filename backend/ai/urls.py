from django.urls import path

from .views import (AIStatusView, DescriptionDraftView, MatchExplanationView,
                    SessionPlanView)

urlpatterns = [
    path("status/", AIStatusView.as_view(), name="ai-status"),
    path("descriptions/draft/", DescriptionDraftView.as_view(),
         name="ai-description-draft"),
    path("recommendations/<int:offer_id>/explanation/",
         MatchExplanationView.as_view(), name="ai-match-explanation"),
    path("sessions/<int:session_id>/plan/", SessionPlanView.as_view(),
         name="ai-session-plan"),
]
