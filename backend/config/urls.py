from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve

from api.admin import admin_site


def static_file(request, path):
    # Serves the files that collectstatic gathered (the /admin/ pages' CSS and
    # JavaScript). Only the admin uses them and they are small, so Django can
    # serve them itself; no extra package or file host is needed. `serve` refuses
    # paths outside STATIC_ROOT.
    return serve(request, path, document_root=settings.STATIC_ROOT)


urlpatterns = [
    path('admin/', admin_site.urls),
    path('api/', include('dashboard.urls')),
    path('api/', include('api.urls')),
    re_path(r'^static/(?P<path>.*)$', static_file, name='static-file'),
]
