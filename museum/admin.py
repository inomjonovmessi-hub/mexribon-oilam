from django.contrib import admin
from django.utils.html import format_html

from .models import Artwork, Exhibition


class ArtworkInline(admin.TabularInline):
    model = Artwork
    extra = 1
    fields = ("image", "thumbnail_preview", "title", "order")
    readonly_fields = ("thumbnail_preview",)

    @admin.display(description="Ko‘rinish")
    def thumbnail_preview(self, obj):
        if obj and obj.image:
            return format_html(
                '<img src="{}" alt="{}" style="height:72px;width:auto;'
                'max-width:120px;object-fit:cover;border-radius:6px;">',
                obj.image.url,
                obj.title or "Eksponat",
            )
        return "Rasm yuklanmagan"


@admin.register(Exhibition)
class ExhibitionAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "theme_color", "is_active", "created_at")
    list_filter = ("is_active", "theme_color", "created_at")
    search_fields = ("title", "description")
    readonly_fields = ("slug", "created_at")
    inlines = (ArtworkInline,)
    fieldsets = (
        (
            "Ko‘rgazma",
            {
                "fields": (
                    "title",
                    "slug",
                    "description",
                    "theme_color",
                    "is_active",
                    "background_music",
                )
            },
        ),
        ("Tizim", {"fields": ("created_at",)}),
    )


@admin.register(Artwork)
class ArtworkAdmin(admin.ModelAdmin):
    list_display = ("thumbnail_preview", "title", "exhibition", "order")
    list_display_links = ("title",)
    list_filter = ("exhibition",)
    ordering = ("exhibition", "order")
    readonly_fields = ("thumbnail_preview",)
    fields = ("exhibition", "title", "image", "thumbnail_preview", "order")

    @admin.display(description="Ko‘rinish")
    def thumbnail_preview(self, obj):
        if obj and obj.image:
            return format_html(
                '<img src="{}" alt="{}" style="height:64px;width:auto;'
                'max-width:100px;object-fit:cover;border-radius:6px;">',
                obj.image.url,
                obj.title or "Eksponat",
            )
        return "Rasm yuklanmagan"
