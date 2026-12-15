from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (AchievementsView, LoginView, LogoutView, MeView,
                    PasswordResetConfirmView, PasswordResetRequestView,
                    ProgramList, RecommendationsView, RegisterView,
                    ReviewViewSet, SkillList, SkillNeedViewSet,
                    SkillOfferViewSet, StreakView, SwapRequestViewSet,
                    SwapSessionViewSet)

router = DefaultRouter()
router.register('offers', SkillOfferViewSet, basename='offers')
router.register('needs', SkillNeedViewSet, basename='needs')
router.register('swap-requests', SwapRequestViewSet, basename='swap-requests')
router.register('sessions', SwapSessionViewSet, basename='sessions')
router.register('reviews', ReviewViewSet, basename='reviews')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/token/', LoginView.as_view(), name='login'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('auth/me/', MeView.as_view(), name='me'),
    path('auth/password-reset/', PasswordResetRequestView.as_view(),
         name='password-reset-request'),
    path('auth/password-reset/confirm/', PasswordResetConfirmView.as_view(),
         name='password-reset-confirm'),
    path('programs/', ProgramList.as_view(), name='programs'),
    path('skills/', SkillList.as_view(), name='skills'),
    path('recommendations/', RecommendationsView.as_view(), name='recommendations'),
    path('achievements/', AchievementsView.as_view(), name='achievements'),
    path('streak/', StreakView.as_view(), name='streak'),
    path('', include(router.urls)),
]
