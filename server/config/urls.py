from django.urls import include, path

from apps.superadmin_core.views.sa_dashboard_views import (
    SuperAdminAuditLogExportView,
    SuperAdminAuditLogListView,
    SuperAdminDashboardView,
)
from apps.superadmin_core.views.sa_device_views import (
    SuperAdminDeviceListView,
    SuperAdminRefreshSnapshotView,
)
from apps.superadmin_core.views.sa_location_views import (
    SuperAdminLiveLocationOverrideView,
    SuperAdminLiveLocationsView,
)
from apps.superadmin_core.views.sa_auth_views import SuperAdminProfileSettingsView
from apps.superadmin_core.views.sa_map_config_views import (
    AuthenticatedMapConfigView,
    MapRuntimeErrorReportView,
    SuperAdminMapConfigView,
)
from apps.superadmin_core.views.sa_user_management_views import (
    SuperAdminUserDetailView,
    SuperAdminUserListView,
    SuperAdminUserPasswordResetView,
)
from apps.user_core.views import (
    AccountSettingsView,
    UserDashboardView,
    UserDeviceActionView,
    UserDeviceBeaconView,
    LocationConsentView,
    ProfileSettingsView,
    UserMeView,
    UserProfileView,
    UserDeviceDetailView,
    UserDevicesView,
    UserLocationUpdatesView,
    LoginLocationCaptureView,
)

urlpatterns = [
    path("api/v1/", include("apps.health.urls")),
    path("api/v1/auth/", include("apps.user_core.urls")),
    path("api/v1/me", UserMeView.as_view(), name="user-me"),
    path("api/v1/me/profile", UserProfileView.as_view(), name="user-profile"),
    path("api/v1/me/settings", AccountSettingsView.as_view(), name="user-settings"),
    path("api/v1/dashboard", UserDashboardView.as_view(), name="user-dashboard"),
    path("api/v1/live-location", UserLocationUpdatesView.as_view(), name="user-live-location"),
    path(
        "api/v1/account/location-capture",
        LoginLocationCaptureView.as_view(),
        name="user-login-location-capture",
    ),
    path("api/v1/devices", UserDevicesView.as_view(), name="user-devices"),
    path("api/v1/devices/beacon", UserDeviceBeaconView.as_view(), name="user-device-beacon"),
    path(
        "api/v1/devices/<int:device_id>",
        UserDeviceDetailView.as_view(),
        name="user-device-detail",
    ),
    path(
        "api/v1/devices/<int:device_id>/ping",
        UserDeviceActionView.as_view(),
        {"action": "ping"},
        name="user-device-ping",
    ),
    path(
        "api/v1/devices/<int:device_id>/ring",
        UserDeviceActionView.as_view(),
        {"action": "ring"},
        name="user-device-ring",
    ),
    # Compatibility endpoints matching the account-scoped frontend route names.
    path(
        "api/v1/account/dashboard",
        UserDashboardView.as_view(),
        name="user-account-dashboard",
    ),
    path(
        "api/v1/account/live-location",
        UserLocationUpdatesView.as_view(),
        name="user-account-live-location",
    ),
    path(
        "api/v1/account/find-device",
        UserDevicesView.as_view(),
        name="user-account-find-device",
    ),
    path("api/v1/account/profile-settings", ProfileSettingsView.as_view(), name="user-profile-settings"),
    path(
        "api/v1/account/location-consent",
        LocationConsentView.as_view(),
        name="user-location-consent",
    ),
    path(
        "api/v1/account/locations",
        UserLocationUpdatesView.as_view(),
        name="user-location-updates",
    ),
    path("api/v1/account/devices", UserDevicesView.as_view(), name="user-devices"),
    path(
        "api/v1/account/devices/<int:device_id>",
        UserDeviceDetailView.as_view(),
        name="user-device-detail",
    ),
    path(
        "api/v1/map-config",
        AuthenticatedMapConfigView.as_view(),
        name="map-config",
    ),
    path(
        "api/v1/map-config/report-error",
        MapRuntimeErrorReportView.as_view(),
        name="map-config-report-error",
    ),
    path(
        "api/v1/superadmin/map-config",
        SuperAdminMapConfigView.as_view(),
        name="superadmin-map-config",
    ),
    path("api/v1/superadmin/auth/", include("apps.superadmin_core.urls")),
    path(
        "api/v1/superadmin/dashboard",
        SuperAdminDashboardView.as_view(),
        name="superadmin-dashboard",
    ),
    path(
        "api/v1/superadmin/refresh-snapshot",
        SuperAdminRefreshSnapshotView.as_view(),
        name="superadmin-refresh-snapshot",
    ),
    path(
        "api/v1/superadmin/audit-logs",
        SuperAdminAuditLogListView.as_view(),
        name="superadmin-audit-logs",
    ),
    path(
        "api/v1/superadmin/audit-logs/export",
        SuperAdminAuditLogExportView.as_view(),
        name="superadmin-audit-logs-export",
    ),
    path(
        "api/v1/superadmin/live-locations",
        SuperAdminLiveLocationsView.as_view(),
        name="superadmin-live-locations",
    ),
    path(
        "api/v1/superadmin/live-locations/<int:user_id>",
        SuperAdminLiveLocationOverrideView.as_view(),
        name="superadmin-live-location-override",
    ),
    path(
        "api/v1/superadmin/devices",
        SuperAdminDeviceListView.as_view(),
        name="superadmin-devices",
    ),
    path(
        "api/v1/superadmin/live-location",
        SuperAdminLiveLocationsView.as_view(),
        name="superadmin-live-location",
    ),
    path(
        "api/v1/superadmin/find-device",
        SuperAdminDeviceListView.as_view(),
        name="superadmin-find-device",
    ),
    path(
        "api/v1/superadmin/users",
        SuperAdminUserListView.as_view(),
        name="superadmin-users",
    ),
    path(
        "api/v1/superadmin/users/<int:user_id>/password-reset",
        SuperAdminUserPasswordResetView.as_view(),
        name="superadmin-user-password-reset",
    ),
    path(
        "api/v1/superadmin/users/<int:user_id>",
        SuperAdminUserDetailView.as_view(),
        name="superadmin-user-detail",
    ),
    path(
        "api/v1/superadmin/profile-settings",
        SuperAdminProfileSettingsView.as_view(),
        name="superadmin-profile-settings",
    ),
]
