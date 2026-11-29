from django.urls import path

from . import views


app_name = "museum"

urlpatterns = [
    path("", views.index, name="index"),
    path("room/", views.room_detail, name="room_detail"),
    path("room/<slug:slug>/", views.room_detail, name="room_detail_by_slug"),
]
