from django.db import DatabaseError, connection
from django.http import JsonResponse
from django.views.decorators.http import require_GET


def database_ready():
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            return cursor.fetchone() == (1,)
    except DatabaseError:
        return False


@require_GET
def api_root(request):
    return JsonResponse({"success": True, "data": {"version": "v1"}})


@require_GET
def health(request):
    ready = database_ready()
    return JsonResponse(
        {
            "success": ready,
            "data": {
                "status": "healthy" if ready else "degraded",
                "database": "ready" if ready else "unavailable",
            },
        },
        status=200 if ready else 503,
    )


@require_GET
def readiness(request):
    ready = database_ready()
    return JsonResponse(
        {
            "success": ready,
            "data": {
                "status": "ready" if ready else "not_ready",
                "checks": {"database": "ok" if ready else "unavailable"},
            },
        },
        status=200 if ready else 503,
    )