import base64
import json
import math
from io import BytesIO
from datetime import timedelta

import qrcode
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_GET, require_POST

from .models import Artwork, Exhibition, MuseumMessage, MuseumParticipant


def _get_default_exhibition():
    exhibition, _ = Exhibition.objects.get_or_create(
        slug="mehribon-oilam",
        defaults={"title": "Mehribon oilam"},
    )
    return exhibition


def _qr_code_data(url):
    image_buffer = BytesIO()
    qrcode.make(url).save(image_buffer, format="PNG")
    return (
        "data:image/png;base64,"
        + base64.b64encode(image_buffer.getvalue()).decode("ascii")
    )


def _request_data(request):
    if len(request.body) > 4096:
        return None
    try:
        payload = json.loads(request.body)
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def _current_participant(request):
    participant_id = request.session.get("museum_participant_id")
    if not participant_id:
        return None
    try:
        return MuseumParticipant.objects.get(pk=participant_id)
    except (MuseumParticipant.DoesNotExist, ValueError):
        return None


def index(request):
    _get_default_exhibition()
    return room_detail(request)


def room_detail(request, slug=None):
    if slug is None:
        exhibition = _get_default_exhibition()
    else:
        exhibition = get_object_or_404(Exhibition, slug=slug)

    artworks = [
        {
            "title": artwork.title,
            "image_url": artwork.image.url,
            "order": artwork.order,
            "exhibition": artwork.exhibition.title,
        }
        for artwork in Artwork.objects.filter(
            exhibition__is_active=True,
            image__gt="",
        ).select_related("exhibition")
    ]
    return render(
        request,
        "room_detail.html",
        {
            "exhibition": exhibition,
            "artworks": artworks,
            "qr_code_data": _qr_code_data(request.build_absolute_uri()),
            "multiplayer_urls": {
                "join": reverse("museum:multiplayer_join"),
                "state": reverse("museum:multiplayer_state"),
                "move": reverse("museum:multiplayer_move"),
                "chat": reverse("museum:multiplayer_chat"),
                "reaction": reverse("museum:multiplayer_reaction"),
            },
        },
    )


@require_POST
def multiplayer_join(request):
    payload = _request_data(request)
    if payload is None:
        return JsonResponse({"error": "Noto‘g‘ri so‘rov."}, status=400)
    name = payload.get("name")
    gender = payload.get("gender")
    if (
        not isinstance(name, str)
        or not isinstance(gender, str)
        or gender not in {"boy", "girl"}
    ):
        return JsonResponse({"error": "Ism yoki personaj tanlovi noto‘g‘ri."}, status=400)
    name = name.strip()
    if not name or len(name) > 32:
        return JsonResponse({"error": "Ism yoki personaj tanlovi noto‘g‘ri."}, status=400)

    participant = _current_participant(request)
    if participant is None:
        participant = MuseumParticipant.objects.create(name=name, gender=gender)
        request.session["museum_participant_id"] = str(participant.pk)
    else:
        participant.name = name
        participant.gender = gender
        participant.save(update_fields=("name", "gender", "last_seen"))
    return JsonResponse({"id": str(participant.pk), "name": participant.name})


@require_GET
def multiplayer_state(request):
    cutoff = timezone.now() - timedelta(seconds=90)
    MuseumParticipant.objects.filter(last_seen__lt=cutoff).delete()
    participants = list(
        MuseumParticipant.objects.values(
            "id", "name", "gender", "x", "y", "z", "yaw", "reaction", "reaction_at"
        )
    )
    messages = list(
        MuseumMessage.objects.order_by("-created_at")
        .values("id", "name", "text", "created_at", "participant_id")
        [:40]
    )
    messages.reverse()
    current = _current_participant(request)
    return JsonResponse(
        {
            "participant_id": str(current.pk) if current else None,
            "participants": participants,
            "messages": messages,
        }
    )


@require_POST
def multiplayer_move(request):
    participant = _current_participant(request)
    if participant is None:
        return JsonResponse({"error": "Avval muzeyga kiring."}, status=401)
    payload = _request_data(request)
    if payload is None:
        return JsonResponse({"error": "Noto‘g‘ri so‘rov."}, status=400)
    try:
        position = [float(payload[key]) for key in ("x", "y", "z", "yaw")]
    except (KeyError, TypeError, ValueError):
        return JsonResponse({"error": "Harakat koordinatalari noto‘g‘ri."}, status=400)
    if (
        not all(math.isfinite(value) for value in position)
        or abs(position[0]) > 12
        or position[1] < 0
        or position[1] > 4.5
        or abs(position[2]) > 1000
    ):
        return JsonResponse({"error": "Harakat koordinatalari chegaradan tashqarida."}, status=400)
    participant.x, participant.y, participant.z, participant.yaw = position
    participant.save(update_fields=("x", "y", "z", "yaw", "last_seen"))
    return JsonResponse({"ok": True})


@require_POST
def multiplayer_chat(request):
    participant = _current_participant(request)
    if participant is None:
        return JsonResponse({"error": "Avval muzeyga kiring."}, status=401)
    payload = _request_data(request)
    if payload is None:
        return JsonResponse({"error": "Noto‘g‘ri so‘rov."}, status=400)
    text = payload.get("text")
    if not isinstance(text, str):
        return JsonResponse({"error": "Xabar matni noto‘g‘ri."}, status=400)
    text = text.strip()
    if not text or len(text) > 300:
        return JsonResponse({"error": "Xabar 1–300 belgi bo‘lishi kerak."}, status=400)
    message = MuseumMessage.objects.create(
        participant=participant,
        name=participant.name,
        text=text,
    )
    return JsonResponse(
        {
            "id": message.pk,
            "name": message.name,
            "text": message.text,
            "created_at": message.created_at.isoformat(),
        },
        status=201,
    )


@require_POST
def multiplayer_reaction(request):
    participant = _current_participant(request)
    if participant is None:
        return JsonResponse({"error": "Avval muzeyga kiring."}, status=401)
    payload = _request_data(request)
    reaction = payload.get("reaction") if payload else None
    if not isinstance(reaction, str) or reaction not in {"wave", "heart", "happy"}:
        return JsonResponse({"error": "Bu emotsiya qo‘llab-quvvatlanmaydi."}, status=400)
    participant.reaction = reaction
    participant.reaction_at = timezone.now()
    participant.save(update_fields=("reaction", "reaction_at", "last_seen"))
    return JsonResponse({"ok": True})
