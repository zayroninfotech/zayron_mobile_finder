# WebSocket URL patterns for user panel

from django.urls import re_path
from .user_location_consumer import UserLocationConsumer

websocket_urlpatterns = [
    re_path(r'ws/user/location/$', UserLocationConsumer.as_asgi()),
]
