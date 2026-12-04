"""Object level authorization guards (OWASP: IDOR / BOLA)."""
from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsOwnerOrReadOnly(BasePermission):
    """Write access only for the owner of the object (offer / need)."""

    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return obj.user_id == request.user.id


class IsSwapParty(BasePermission):
    """Read/write access only for the requester or receiver of the swap.

    Works for both SwapRequest objects and SwapSession objects (which nest
    their swap under swap_request).
    """

    def has_object_permission(self, request, view, obj):
        swap = getattr(obj, 'swap_request', obj)
        user = request.user
        return user.id in (swap.requester_id, swap.receiver_id)
