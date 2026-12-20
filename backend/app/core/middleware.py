import time
from collections import defaultdict, deque

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

RATE_LIMIT_WINDOW_SECONDS = 60.0
EXEMPT_PATHS = {"/api/health"}


def json_error(status: int, code: str, message: str, headers: dict | None = None) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}}, headers=headers)


class RequestSizeLimitMiddleware:
    def __init__(self, app: ASGIApp, max_bytes: int):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        declared = headers.get(b"content-length")
        if declared is not None and declared.isdigit() and int(declared) > self.max_bytes:
            await json_error(413, "payload_too_large", "Request body is too large.")(scope, receive, send)
            return
        received = 0
        exceeded = False

        async def limited_receive():
            nonlocal received, exceeded
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_bytes:
                    exceeded = True
                    return {"type": "http.request", "body": b"", "more_body": False}
            return message

        async def guarded_send(message):
            if exceeded and message["type"] == "http.response.start":
                await json_error(413, "payload_too_large", "Request body is too large.")(scope, receive, send)
                return
            if exceeded:
                return
            await send(message)

        await self.app(scope, limited_receive, guarded_send)


class RateLimitMiddleware:
    def __init__(self, app: ASGIApp, per_minute: int, trust_proxy_headers: bool = False):
        self.app = app
        self.per_minute = per_minute
        self.trust_proxy_headers = trust_proxy_headers
        self.hits: dict[str, deque] = defaultdict(deque)

    def client_key(self, scope: Scope) -> str:
        if self.trust_proxy_headers:
            forwarded = dict(scope["headers"]).get(b"x-forwarded-for")
            if forwarded:
                return forwarded.decode().split(",")[0].strip()
        client = scope.get("client")
        return client[0] if client else "unknown"

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] != "http" or scope["path"] in EXEMPT_PATHS or scope["method"] == "OPTIONS" or self.per_minute <= 0:
            await self.app(scope, receive, send)
            return
        now = time.monotonic()
        window = self.hits[self.client_key(scope)]
        while window and now - window[0] > RATE_LIMIT_WINDOW_SECONDS:
            window.popleft()
        if len(window) >= self.per_minute:
            retry_after = max(1, int(RATE_LIMIT_WINDOW_SECONDS - (now - window[0])))
            await json_error(429, "rate_limited", "Too many requests. Please slow down.", {"Retry-After": str(retry_after)})(scope, receive, send)
            return
        window.append(now)
        if len(self.hits) > 5000:
            for key in [k for k, v in self.hits.items() if not v or now - v[-1] > RATE_LIMIT_WINDOW_SECONDS]:
                del self.hits[key]
        await self.app(scope, receive, send)


class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers += [(b"x-content-type-options", b"nosniff"), (b"referrer-policy", b"no-referrer"), (b"x-frame-options", b"DENY")]
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_with_headers)
