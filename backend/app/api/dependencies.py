from fastapi import Request

from app.ml.model_store import ModelStore


def get_store(request: Request) -> ModelStore:
    return request.app.state.model_store
