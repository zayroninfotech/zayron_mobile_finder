from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None

    data = response.data
    if isinstance(data, dict) and "detail" in data:
        message = str(data["detail"])
        errors = {
            key: value
            for key, value in data.items()
            if key != "detail"
        }
    else:
        message = "The request could not be completed."
        errors = data

    response.data = {
        "success": False,
        "message": message,
    }
    if errors:
        response.data["errors"] = errors
    return response
