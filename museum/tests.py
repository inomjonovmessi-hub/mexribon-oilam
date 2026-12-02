import base64
import json
import os
from io import BytesIO
import tempfile
from unittest.mock import patch

from django.apps import apps
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db.models.signals import post_migrate
from django.test import TestCase, override_settings
from django.urls import resolve, reverse
from PIL import Image

from .models import Artwork, Exhibition


class MuseumViewTests(TestCase):
    def setUp(self):
        self.media_directory = tempfile.TemporaryDirectory()
        self.settings_override = override_settings(
            MEDIA_ROOT=self.media_directory.name,
            STORAGES={
                "default": {
                    "BACKEND": "django.core.files.storage.FileSystemStorage",
                },
                "staticfiles": {
                    "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
                },
            },
        )
        self.settings_override.enable()
        self.addCleanup(self.settings_override.disable)
        self.addCleanup(self.media_directory.cleanup)

    def test_homepage_opens_museum_entry_with_invite_qr(self):
        response = self.client.get(reverse("museum:index"))
        exhibition = Exhibition.objects.get(slug="mehribon-oilam")
        qr_code_data = response.context["qr_code_data"]

        self.assertEqual(response.status_code, 200)
        self.assertEqual(exhibition.title, "Mehribon oilam")
        self.assertTrue(qr_code_data.startswith("data:image/png;base64,"))
        qr_png = base64.b64decode(qr_code_data.partition(",")[2])
        with Image.open(BytesIO(qr_png)) as qr_image:
            self.assertEqual(qr_image.format, "PNG")
        self.assertContains(response, 'id="entry-screen"')
        self.assertContains(response, "Taklif qilish / QR")
        self.assertContains(response, "Ismingizni kiriting")

    def test_room_url_creates_default_exhibition_if_not_created_yet(self):
        response = self.client.get(reverse("museum:room_detail"))

        self.assertEqual(response.status_code, 200)
        self.assertTrue(Exhibition.objects.filter(slug="mehribon-oilam").exists())
        self.assertContains(response, "artworks-json")
        self.assertContains(response, 'class="room-page day-mode"')
        self.assertContains(response, 'aria-pressed="true"')

    def test_room_page_includes_uploaded_artworks_in_order(self):
        exhibition = Exhibition.objects.create(slug="mehribon-oilam")
        first_art = Artwork.objects.create(
            exhibition=exhibition,
            title="Birinchi xotira",
            image=SimpleUploadedFile(
                "first.png",
                self._png_image_bytes(),
                content_type="image/png",
            ),
            order=1,
        )
        second_art = Artwork.objects.create(
            exhibition=exhibition,
            title="Ikkinchi xotira",
            image=SimpleUploadedFile(
                "second.png",
                self._png_image_bytes(),
                content_type="image/png",
            ),
            order=2,
        )

        response = self.client.get(reverse("museum:room_detail"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, first_art.title)
        self.assertContains(response, second_art.title)
        self.assertContains(response, first_art.image.url)
        self.assertContains(response, second_art.image.url)

    def test_legacy_slug_room_route_still_resolves(self):
        exhibition = Exhibition.objects.create(slug="oilaviy-xotiralar")
        response = self.client.get(
            reverse("museum:room_detail_by_slug", kwargs={"slug": exhibition.slug})
        )

        self.assertEqual(response.status_code, 200)

    def test_room_only_displays_artworks_from_active_exhibitions(self):
        active = Exhibition.objects.create(slug="faol-korgazma")
        inactive = Exhibition.objects.create(slug="yopiq-korgazma", is_active=False)
        active_artwork = Artwork.objects.create(
            exhibition=active,
            title="Faol surat",
            image=SimpleUploadedFile(
                "active.png",
                self._png_image_bytes(),
                content_type="image/png",
            ),
        )
        inactive_artwork = Artwork.objects.create(
            exhibition=inactive,
            title="Yopiq surat",
            image=SimpleUploadedFile(
                "inactive.png",
                self._png_image_bytes(),
                content_type="image/png",
            ),
        )

        response = self.client.get(reverse("museum:room_detail"))

        self.assertContains(response, active_artwork.title)
        self.assertNotContains(response, inactive_artwork.title)

    def test_multiplayer_join_move_chat_and_reaction_are_shared(self):
        first_client = self.client
        second_client = self.client_class()
        join_url = reverse("museum:multiplayer_join")
        join_payload = {"name": "Aziza", "gender": "girl"}
        first_join = first_client.post(
            join_url,
            data=json.dumps(join_payload),
            content_type="application/json",
        )
        second_join = second_client.post(
            join_url,
            data=json.dumps({"name": "Ali", "gender": "boy"}),
            content_type="application/json",
        )
        self.assertEqual(first_join.status_code, 200)
        self.assertEqual(second_join.status_code, 200)

        move_response = first_client.post(
            reverse("museum:multiplayer_move"),
            data=json.dumps({"x": 1.5, "y": 4.2, "z": -3.0, "yaw": 0.6}),
            content_type="application/json",
        )
        chat_response = first_client.post(
            reverse("museum:multiplayer_chat"),
            data=json.dumps({"text": "Assalomu alaykum!"}),
            content_type="application/json",
        )
        reaction_response = first_client.post(
            reverse("museum:multiplayer_reaction"),
            data=json.dumps({"reaction": "heart"}),
            content_type="application/json",
        )
        state = second_client.get(reverse("museum:multiplayer_state")).json()

        self.assertEqual(move_response.status_code, 200)
        self.assertEqual(chat_response.status_code, 201)
        self.assertEqual(reaction_response.status_code, 200)
        self.assertEqual(len(state["participants"]), 2)
        first_player = next(
            player for player in state["participants"]
            if str(player["id"]) == first_join.json()["id"]
        )
        self.assertEqual(first_player["x"], 1.5)
        self.assertEqual(first_player["y"], 4.2)
        self.assertEqual(first_player["reaction"], "heart")
        self.assertEqual(state["messages"][-1]["text"], "Assalomu alaykum!")

    def test_multiplayer_accepts_positions_in_widened_gallery(self):
        join_response = self.client.post(
            reverse("museum:multiplayer_join"),
            data=json.dumps({"name": "Aziza", "gender": "girl"}),
            content_type="application/json",
        )
        move_response = self.client.post(
            reverse("museum:multiplayer_move"),
            data=json.dumps({"x": 13.0, "y": 0, "z": 0, "yaw": 0}),
            content_type="application/json",
        )

        self.assertEqual(join_response.status_code, 200)
        self.assertEqual(move_response.status_code, 200)

    def test_multiplayer_rejects_invalid_character_and_unauthenticated_move(self):
        join_response = self.client.post(
            reverse("museum:multiplayer_join"),
            data=json.dumps({"name": " ", "gender": "unknown"}),
            content_type="application/json",
        )
        malformed_gender = self.client.post(
            reverse("museum:multiplayer_join"),
            data=json.dumps({"name": "Aziza", "gender": []}),
            content_type="application/json",
        )
        move_response = self.client.post(
            reverse("museum:multiplayer_move"),
            data=json.dumps({"x": 0, "y": 0, "z": 0, "yaw": 0}),
            content_type="application/json",
        )

        self.assertEqual(join_response.status_code, 400)
        self.assertEqual(malformed_gender.status_code, 400)
        self.assertEqual(move_response.status_code, 401)

        valid_join = self.client.post(
            reverse("museum:multiplayer_join"),
            data=json.dumps({"name": "Aziza", "gender": "girl"}),
            content_type="application/json",
        )
        malformed_reaction = self.client.post(
            reverse("museum:multiplayer_reaction"),
            data=json.dumps({"reaction": []}),
            content_type="application/json",
        )
        self.assertEqual(valid_join.status_code, 200)
        self.assertEqual(malformed_reaction.status_code, 400)

    def test_media_route_is_registered(self):
        match = resolve("/media/example.png")
        self.assertEqual(match.kwargs["path"], "example.png")

    @staticmethod
    def _png_image_bytes():
        buffer = BytesIO()
        Image.new("RGB", (4, 4), color="orange").save(buffer, format="PNG")
        return buffer.getvalue()


class DeploymentSuperuserTests(TestCase):
    def test_post_migrate_creates_superuser_once_when_password_is_configured(self):
        password = "Test-only-Strong-Password-912!"
        sender = apps.get_app_config("museum")

        with patch.dict(os.environ, {"DJANGO_SUPERUSER_PASSWORD": password}):
            post_migrate.send(
                sender=sender,
                app_config=sender,
                using="default",
                verbosity=0,
                interactive=False,
                apps=apps,
            )
            post_migrate.send(
                sender=sender,
                app_config=sender,
                using="default",
                verbosity=0,
                interactive=False,
                apps=apps,
            )

        user = get_user_model().objects.get(username="17")
        self.assertEqual(user.email, "admin@example.com")
        self.assertTrue(user.is_superuser)
        self.assertTrue(user.is_staff)
        self.assertTrue(user.check_password(password))
        self.assertEqual(get_user_model().objects.filter(username="17").count(), 1)

    def test_post_migrate_skips_creation_without_password(self):
        sender = apps.get_app_config("museum")

        with patch.dict(os.environ, {"DJANGO_SUPERUSER_PASSWORD": ""}):
            post_migrate.send(
                sender=sender,
                app_config=sender,
                using="default",
                verbosity=0,
                interactive=False,
                apps=apps,
            )

        self.assertFalse(get_user_model().objects.filter(username="17").exists())
