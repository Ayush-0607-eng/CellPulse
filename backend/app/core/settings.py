from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    allowed_origins: str = "http://localhost:4317,http://127.0.0.1:4317"
    rate_limit_per_minute: int = 90
    max_request_bytes: int = 65536
    log_level: str = "INFO"
    enable_api_docs: bool = True
    trust_proxy_headers: bool = False

    @property
    def origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
