from rest_framework.permissions import BasePermission


class DenyAllPermission(BasePermission):
    def has_permission(self, request, view):
        return False


class UserRolePermission(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "USER"
        )


class SuperAdminRolePermission(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "SUPERADMIN"
        )
