"""Authentication, signed HttpOnly sessions, CSRF protection, rate limiting, and security headers."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import threading
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Any, Literal
from urllib.parse import urlsplit

from fastapi import HTTPException, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import BaseModel, Field

from config.settings import settings

SESSION_COOKIE_NAME = "fieldshift_session"
PriorityLiteral = Literal["save_water", "soil_n2", "pest_break", "cash_income"]


@dataclass(frozen=True)
class SessionPrincipal:
    """Verified caller identity derived from an HttpOnly session cookie or admin API key."""

    role: Literal["farmer", "admin"]
    zone_id: str
    display_name: str
    priority: str | None
    csrf_token: str
    via_api_key: bool = False


class SessionCreateRequest(BaseModel):
    """Payload for establishing a signed HttpOnly farmer or admin session."""

    role: Literal["farmer", "admin"] = "farmer"
    name: str | None = Field(default=None, max_length=120)
    zone_id: str | None = Field(default=None, max_length=64)
    priority: PriorityLiteral | None = None
    admin_key: str | None = Field(default=None, max_length=256)


class _SlidingRateLimiter:
    """Simple thread-safe per-IP sliding-window rate limiter."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)

    def check(self, client_ip: str, bucket: str, limit: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        key = (bucket, client_ip)
        with self._lock:
            dq = self._hits[key]
            while dq and dq[0] < cutoff:
                dq.popleft()
            if len(dq) >= limit:
                raise HTTPException(
                    status_code=429,
                    detail="Too many requests. Please wait a moment before retrying.",
                )
            dq.append(now)


rate_limiter = _SlidingRateLimiter()


def client_ip_for(request: Request) -> str:
    return request.client.host if request.client and request.client.host else "unknown"


def is_https_request(request: Request) -> bool:
    if request.url.scheme.lower() == "https":
        return True
    fwd_proto = request.headers.get("x-forwarded-proto", "")
    first_proto = fwd_proto.split(",")[0].strip().lower()
    return first_proto == "https"


def _b64u_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64u_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode((data + padding).encode("ascii"))


def sign_session_token(payload: dict[str, Any]) -> str:
    body = _b64u_encode(json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8"))
    sig = hmac.new(
        settings.session_secret.encode("utf-8"),
        body.encode("ascii"),
        hashlib.sha256,
    ).hexdigest()
    return f"{body}.{sig}"


def verify_session_token(token: str | None) -> SessionPrincipal | None:
    if not token or "." not in token:
        return None
    try:
        body, sig = token.split(".", 1)
        expected_sig = hmac.new(
            settings.session_secret.encode("utf-8"),
            body.encode("ascii"),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return None
        data = json.loads(_b64u_decode(body).decode("utf-8"))
        if int(data.get("exp", 0)) <= int(time.time()):
            return None
        role = data.get("role")
        if role not in ("farmer", "admin"):
            return None
        return SessionPrincipal(
            role=role,
            zone_id=str(data.get("zone_id") or ""),
            display_name=str(data.get("display_name") or ""),
            priority=data.get("priority"),
            csrf_token=str(data.get("csrf") or ""),
            via_api_key=False,
        )
    except Exception:
        return None


def set_session_cookie(response: Response, request: Request, principal: SessionPrincipal) -> None:
    now = int(time.time())
    token = sign_session_token(
        {
            "role": principal.role,
            "zone_id": principal.zone_id,
            "display_name": principal.display_name,
            "priority": principal.priority,
            "csrf": principal.csrf_token,
            "iat": now,
            "exp": now + settings.session_ttl_seconds,
        }
    )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=settings.session_ttl_seconds,
        httponly=True,
        secure=settings.cookie_secure or settings.enforce_https or is_https_request(request),
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response, request: Request) -> None:
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        httponly=True,
        secure=settings.cookie_secure or settings.enforce_https or is_https_request(request),
        samesite="lax",
        path="/",
    )


def verify_same_origin(request: Request) -> None:
    """Reject cross-origin mutating requests when Origin/Referer does not match allowlist or host."""
    origin = request.headers.get("origin")
    referer = request.headers.get("referer")
    candidate = origin or referer
    if not candidate:
        return
    parsed = urlsplit(candidate)
    req_origin = f"{parsed.scheme}://{parsed.netloc}".lower() if parsed.scheme and parsed.netloc else ""
    allowed = {o.rstrip("/").lower() for o in settings.allowed_origins}
    host_header = (request.headers.get("host") or "").lower()
    if req_origin in allowed or (host_header and parsed.netloc.lower() == host_header):
        return
    raise HTTPException(status_code=403, detail="Cross-origin request rejected")


def authenticate_request(request: Request, require_csrf: bool = True) -> SessionPrincipal:
    """Authenticate caller via X-API-Key or signed HttpOnly cookie + CSRF header."""
    api_key = request.headers.get("x-api-key", "").strip()
    if api_key:
        if settings.admin_api_key and hmac.compare_digest(api_key, settings.admin_api_key):
            return SessionPrincipal(
                role="admin",
                zone_id="*",
                display_name="Operator",
                priority=None,
                csrf_token="",
                via_api_key=True,
            )
        raise HTTPException(status_code=401, detail="Invalid API key")

    principal = verify_session_token(request.cookies.get(SESSION_COOKIE_NAME))
    if principal is None:
        raise HTTPException(status_code=401, detail="Authentication required")

    if require_csrf and request.method in ("POST", "PUT", "PATCH", "DELETE"):
        verify_same_origin(request)
        csrf_hdr = request.headers.get("x-csrf-token", "")
        if not csrf_hdr or not hmac.compare_digest(csrf_hdr, principal.csrf_token):
            raise HTTPException(status_code=403, detail="Missing or invalid CSRF token")

    return principal


def require_admin_principal(request: Request) -> SessionPrincipal:
    principal = authenticate_request(request, require_csrf=True)
    if principal.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator role required for this action")
    return principal


def build_principal(
    role: Literal["farmer", "admin"],
    zone_id: str,
    display_name: str,
    priority: str | None,
) -> SessionPrincipal:
    return SessionPrincipal(
        role=role,
        zone_id=zone_id,
        display_name=display_name.strip()[:80],
        priority=priority,
        csrf_token=secrets.token_urlsafe(16),
        via_api_key=False,
    )


def enforce_https_and_headers_middleware(html_csp: str):
    """Create Starlette/FastAPI HTTP middleware for HTTPS enforcement and security headers."""

    async def _middleware(request: Request, call_next):
        if settings.enforce_https and not is_https_request(request):
            if request.method in ("GET", "HEAD"):
                https_url = str(request.url.replace(scheme="https"))
                return RedirectResponse(url=https_url, status_code=308)
            return JSONResponse({"detail": "HTTPS is required"}, status_code=403)

        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "geolocation=(), microphone=(), camera=()"
        )
        content_type = response.headers.get("content-type", "").lower()
        if "text/html" in content_type:
            response.headers.setdefault("Content-Security-Policy", html_csp)
        else:
            response.headers.setdefault(
                "Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"
            )
        if settings.enforce_https or is_https_request(request):
            response.headers.setdefault(
                "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
            )
        return response

    return _middleware
