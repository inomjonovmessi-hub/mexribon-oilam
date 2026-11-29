from django.contrib import admin
from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve


admin.site.site_header = "Mehribon oilam — Admin Panel"
admin.site.site_title = "Mehribon oilam boshqaruvi"
admin.site.index_title = "Xotiralar va ko‘rgazmalar"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", include("museum.urls")),
    re_path(
        r"^media/(?P<path>.*)$",
        serve,
        {"document_root": settings.MEDIA_ROOT},
    ),
]
