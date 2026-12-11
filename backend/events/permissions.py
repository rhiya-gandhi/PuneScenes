"""Role-specific access checks for event and support APIs."""

from rest_framework.permissions import BasePermission


class IsHost(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.role == 'host')


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.role == 'admin')
