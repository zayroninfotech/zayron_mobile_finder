# WebSocket URL patterns for SuperAdmin panel

from django.urls import re_path
from .sa_broadcast_consumer import SuperAdminBroadcastConsumer

websocket_urlpatterns = [
    re_path(r'ws/superadmin/broadcast/$', SuperAdminBroadcastConsumer.as_asgi()),
]
