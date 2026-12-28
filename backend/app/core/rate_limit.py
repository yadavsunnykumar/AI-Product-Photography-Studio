from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import get_settings

# In-memory counters: per process. Use a Redis storage_uri before running multiple workers.
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["120/minute"],
    enabled=get_settings().rate_limit_enabled,
)
AUTH_LIMIT = "10/minute"
UPLOAD_LIMIT = "30/minute"
GENERATION_LIMIT = "10/minute"
