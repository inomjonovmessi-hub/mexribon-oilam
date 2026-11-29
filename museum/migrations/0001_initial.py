import museum.storage
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="Exhibition",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "title",
                    models.CharField(
                        default="Mening mehribon opam",
                        max_length=200,
                        verbose_name="Ko‘rgazma nomi",
                    ),
                ),
                ("slug", models.SlugField(blank=True, max_length=220, unique=True)),
                ("description", models.TextField(verbose_name="Samimiy tabrik matni")),
                (
                    "background_music",
                    models.FileField(
                        blank=True,
                        null=True,
                        storage=museum.storage.ExhibitionMusicStorage(),
                        upload_to="music/",
                        verbose_name="Fon musiqasi",
                    ),
                ),
                (
                    "theme_color",
                    models.CharField(
                        choices=[
                            ("classic", "Iliq oq klassik galereya"),
                            ("modern", "Nafis to‘q zamonaviy galereya"),
                        ],
                        default="classic",
                        max_length=20,
                        verbose_name="Galereya mavzusi",
                    ),
                ),
                (
                    "qr_code",
                    models.ImageField(
                        blank=True,
                        upload_to="qr_codes/",
                        verbose_name="Ko‘rgazma QR-kodi",
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={
                "verbose_name": "Ko‘rgazma",
                "verbose_name_plural": "Ko‘rgazmalar",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="Artwork",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("title", models.CharField(blank=True, max_length=200, verbose_name="Surat izohi")),
                ("image", models.ImageField(upload_to="artworks/", verbose_name="Xotira surati")),
                ("order", models.PositiveIntegerField(default=0, verbose_name="Tartib raqami")),
                (
                    "exhibition",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="artworks",
                        to="museum.exhibition",
                        verbose_name="Ko‘rgazma",
                    ),
                ),
            ],
            options={
                "verbose_name": "Eksponat",
                "verbose_name_plural": "Eksponatlar",
                "ordering": ["order", "pk"],
            },
        ),
    ]
