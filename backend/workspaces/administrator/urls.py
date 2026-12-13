from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (AdminAchievementViewSet, AdminNeedViewSet,
                    AdminOfferViewSet, AdminProgramViewSet,
                    AdminReviewViewSet, AdminSessionViewSet,
                    AdminSkillViewSet, AdminSwapRequestViewSet,
                    AdminUserViewSet, AdminWorkspaceView)

router = DefaultRouter()
router.register('users', AdminUserViewSet, basename='admin-users')
router.register('programs', AdminProgramViewSet, basename='admin-programs')
router.register('skills', AdminSkillViewSet, basename='admin-skills')
router.register('offers', AdminOfferViewSet, basename='admin-offers')
router.register('needs', AdminNeedViewSet, basename='admin-needs')
router.register('reviews', AdminReviewViewSet, basename='admin-reviews')
router.register('swap-requests', AdminSwapRequestViewSet, basename='admin-swap-requests')
router.register('sessions', AdminSessionViewSet, basename='admin-sessions')
router.register('achievements', AdminAchievementViewSet, basename='admin-achievements')

app_name = 'administrator_module'

urlpatterns = [
    path('', AdminWorkspaceView.as_view(), name='workspace'),
    path('', include(router.urls)),
]
