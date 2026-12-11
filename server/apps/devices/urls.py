from django.urls import path

from .views import DeviceDetailView, DeviceListView, LocationView

urlpatterns = [
    path("devices/", DeviceListView.as_view(), name="device-list"),
    path("devices/<uuid:device_uuid>/", DeviceDetailView.as_view(), name="device-detail"),
    path(
        "tracking/<uuid:device_uuid>/location/",
        LocationView.as_view(),
        name="device-location",
    ),
]
