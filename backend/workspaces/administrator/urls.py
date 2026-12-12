from django.urls import path

from .views import AdminWorkspaceView

app_name = 'administrator_module'

urlpatterns = [
    path('', AdminWorkspaceView.as_view(), name='workspace'),
]
