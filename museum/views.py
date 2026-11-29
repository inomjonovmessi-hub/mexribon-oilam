import base64
from io import BytesIO

import qrcode
from django.shortcuts import get_object_or_404, render

from .models import Exhibition


def _get_default_exhibition():
    exhibition, _ = Exhibition.objects.get_or_create(
        slug="mehribon-oilam",
        defaults={"title": "Mehribon oilam"},
    )
    return exhibition


def index(request):
    _get_default_exhibition()
    room_url = request.build_absolute_uri("/room/")
    qr_image = qrcode.make(room_url)
    image_buffer = BytesIO()
    qr_image.save(image_buffer, format="PNG")
    qr_code_data = (
        "data:image/png;base64,"
        + base64.b64encode(image_buffer.getvalue()).decode("ascii")
    )

    return render(
        request,
        "index.html",
        {
            "qr_code_data": qr_code_data,
        },
    )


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
        }
        for artwork in exhibition.artworks.all()
    ]
    return render(
        request,
        "room_detail.html",
        {
            "exhibition": exhibition,
            "artworks": artworks,
        },
    )
