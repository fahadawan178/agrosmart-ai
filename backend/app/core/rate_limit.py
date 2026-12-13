"""Simple in-memory sliding-window rate limiting (per process)."""
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

_buckets: dict[str, deque] = defaultdict(deque)


def check_rate_limit(key: str, limit: int, window_seconds: int = 60) -> None:
    now = time.monotonic()
    bucket = _buckets[key]
    while bucket and bucket[0] <= now - window_seconds:
        bucket.popleft()
    if len(bucket) >= limit:
        raise HTTPException(
            status_code=429, detail="Too many requests. Please try again shortly."
        )
    bucket.append(now)


def rate_limit(limit: int, window_seconds: int = 60):
    """FastAPI dependency factory keyed by client IP + path."""

    def dependency(request: Request) -> None:
        client = request.client.host if request.client else "unknown"
        check_rate_limit(f"{client}:{request.url.path}", limit, window_seconds)

    return dependency
