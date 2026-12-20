import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("ev_battery.errors")


class ModelsUnavailableError(Exception):
    pass


class UnknownResourceError(Exception):
    pass


def error_body(code: str, message: str, details=None) -> dict:
    body = {"error": {"code": code, "message": message}}
    if details is not None:
        body["error"]["details"] = details
    return body


def sanitise_validation_errors(errors: list[dict]) -> list[dict]:
    return [{"field": ".".join(str(part) for part in item["loc"] if part != "body"), "message": item["msg"]} for item in errors]


def register_error_handlers(application: FastAPI) -> None:
    @application.exception_handler(RequestValidationError)
    async def validation_handler(request: Request, error: RequestValidationError):
        return JSONResponse(status_code=422, content=error_body("validation_error", "The request contains invalid values.", sanitise_validation_errors(error.errors())))

    @application.exception_handler(ModelsUnavailableError)
    async def unavailable_handler(request: Request, error: ModelsUnavailableError):
        return JSONResponse(status_code=503, content=error_body("models_unavailable", str(error)))

    @application.exception_handler(UnknownResourceError)
    async def unknown_handler(request: Request, error: UnknownResourceError):
        return JSONResponse(status_code=404, content=error_body("not_found", str(error)))

    @application.exception_handler(StarletteHTTPException)
    async def http_handler(request: Request, error: StarletteHTTPException):
        return JSONResponse(status_code=error.status_code, content=error_body("http_error", str(error.detail)))

    @application.exception_handler(Exception)
    async def unexpected_handler(request: Request, error: Exception):
        logger.exception("Unhandled error on %s", request.url.path)
        return JSONResponse(status_code=500, content=error_body("internal_error", "An internal error occurred."))
