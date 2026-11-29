from django.db import models
from django.utils.text import slugify

from .storage import ExhibitionMusicStorage


class Exhibition(models.Model):
    class Theme(models.TextChoices):
        CLASSIC = "classic", "Iliq oq klassik galereya"
        MODERN = "modern", "Nafis to‘q zamonaviy galereya"

    title = models.CharField(
        max_length=200,
        default="Mehribon oilam",
        verbose_name="Ko‘rgazma nomi",
    )
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    description = models.TextField(
        blank=True,
        default="Eng qadrli oilamizga mehr va ezgu tilaklar bilan.",
        verbose_name="Samimiy tabrik matni",
    )
    background_music = models.FileField(
        upload_to="music/",
        blank=True,
        null=True,
        storage=ExhibitionMusicStorage(),
        verbose_name="Fon musiqasi",
    )
    theme_color = models.CharField(
        max_length=20,
        choices=Theme.choices,
        default=Theme.CLASSIC,
        verbose_name="Galereya mavzusi",
    )
    qr_code = models.ImageField(
        upload_to="qr_codes/",
        blank=True,
        verbose_name="Ko‘rgazma QR-kodi",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Ko‘rgazma"
        verbose_name_plural = "Ko‘rgazmalar"

    def __str__(self):
        return self.title

    def get_absolute_url(self):
        from django.urls import reverse

        if self.slug == "mehribon-oilam":
            return reverse("museum:room_detail")
        return reverse("museum:room_detail_by_slug", kwargs={"slug": self.slug})

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.title) or "mening-mehribon-opam"
            candidate = base_slug
            suffix = 2
            while Exhibition.objects.filter(slug=candidate).exclude(pk=self.pk).exists():
                candidate = f"{base_slug}-{suffix}"
                suffix += 1
            self.slug = candidate

        super().save(*args, **kwargs)


class Artwork(models.Model):
    exhibition = models.ForeignKey(
        Exhibition,
        related_name="artworks",
        on_delete=models.CASCADE,
        verbose_name="Ko‘rgazma",
    )
    title = models.CharField(
        max_length=200,
        blank=True,
        verbose_name="Surat izohi",
    )
    image = models.ImageField(upload_to="artworks/", verbose_name="Xotira surati")
    order = models.PositiveIntegerField(default=0, verbose_name="Tartib raqami")

    class Meta:
        ordering = ["order", "pk"]
        verbose_name = "Eksponat"
        verbose_name_plural = "Eksponatlar"

    def __str__(self):
        return self.title or f"{self.exhibition.title} — eksponat"
