import logging
import os

from django.apps import AppConfig
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models.signals import post_migrate


logger = logging.getLogger(__name__)


def create_deployment_superuser(sender, using, **kwargs):
    user_model = get_user_model()
    manager = user_model._default_manager.db_manager(using)
    username = "17"

    if manager.filter(username=username).exists():
        return

    password = os.environ.get("DJANGO_SUPERUSER_PASSWORD")
    if not password:
        logger.warning(
            "Skipping deployment superuser creation: "
            "DJANGO_SUPERUSER_PASSWORD is not set."
        )
        return

    try:
        with transaction.atomic(using=using):
            manager.create_superuser(
                username=username,
                email="admin@example.com",
                password=password,
            )
    except IntegrityError:
        if not manager.filter(username=username).exists():
            raise


class MuseumConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "museum"

    def ready(self):
        post_migrate.connect(
            create_deployment_superuser,
            sender=self,
            dispatch_uid="museum.create_deployment_superuser",
        )
