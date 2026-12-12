from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('core.urls')),
    path('api/ai/', include('ai.urls')),
    path('api/instructor/', include('workspaces.instructor.urls')),
    path('api/admin/', include('workspaces.administrator.urls')),
]
