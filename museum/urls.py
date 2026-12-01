from django.urls import path

from . import views


app_name = "museum"

urlpatterns = [
    path("", views.index, name="index"),
    path("room/", views.room_detail, name="room_detail"),
    path("room/<slug:slug>/", views.room_detail, name="room_detail_by_slug"),
    path("api/multiplayer/join/", views.multiplayer_join, name="multiplayer_join"),
    path("api/multiplayer/state/", views.multiplayer_state, name="multiplayer_state"),
    path("api/multiplayer/move/", views.multiplayer_move, name="multiplayer_move"),
    path("api/multiplayer/chat/", views.multiplayer_chat, name="multiplayer_chat"),
    path(
        "api/multiplayer/reaction/",
        views.multiplayer_reaction,
        name="multiplayer_reaction",
    ),
]
