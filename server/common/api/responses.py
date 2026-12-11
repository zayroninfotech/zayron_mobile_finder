from typing import Any

from rest_framework.response import Response

def success_response(
    message: str,
    data: Any = None,
    status_code: int = 200,
) -> Response:

    payload = {
        "success": True,
        "message": message,
    }

    if data is not None:
        payload["data"] = data

    return Response(
        payload,
        status=status_code,
    )


def error_response(
    message: str,
    errors: Any = None,
    status_code: int = 400,
) -> Response:

    payload = {
        "success": False,
        "message": message,
    }

    if errors is not None:
        payload["errors"] = errors

    return Response(
        payload,
        status=status_code,
    )