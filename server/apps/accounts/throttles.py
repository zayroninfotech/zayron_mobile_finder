from rest_framework.throttling import SimpleRateThrottle
from django.utils.crypto import salted_hmac


class HashedFieldThrottle(SimpleRateThrottle):
    field_name = ""

    def get_cache_key(self, request, view):
        value = request.data.get(self.field_name)
        if not isinstance(value, str) or not value:
            return None

        identifier = salted_hmac(
            f"accounts.{self.__class__.__name__}",
            value.strip().lower(),
        ).hexdigest()
        return self.cache_format % {
            "scope": self.scope,
            "ident": identifier,
        }


class EmailIdentifierThrottle(HashedFieldThrottle):
    scope = "email_identifier"
    field_name = "email"
