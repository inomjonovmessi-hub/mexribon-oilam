import base64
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

    def test_homepage_creates_default_exhibition_and_embedded_room_qr(self):
        response = self.client.get(reverse("museum:index"))
        exhibition = Exhibition.objects.get(slug="mehribon-oilam")
        qr_code_data = response.context["qr_code_data"]

        self.assertEqual(response.status_code, 200)
        self.assertEqual(exhibition.title, "Mehribon oilam")
        self.assertTrue(qr_code_data.startswith("data:image/png;base64,"))
        qr_png = base64.b64decode(qr_code_data.partition(",")[2])
        with Image.open(BytesIO(qr_png)) as qr_image:
            self.assertEqual(qr_image.format, "PNG")
        self.assertContains(response, 'href="/room/"')
        self.assertNotContains(response, "Xotiralar xonalari")

    def test_room_url_creates_default_exhibition_if_not_created_yet(self):
        response = self.client.get(reverse("museum:room_detail"))

        self.assertEqual(response.status_code, 200)
        self.assertTrue(Exhibition.objects.filter(slug="mehribon-oilam").exists())
        self.assertContains(response, "artworks-json")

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
