import os

from django.core.asgi import get_asgi_application

from config.env import load_server_env

load_server_env()
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.development")

django_application = get_asgi_application()

application = django_application
