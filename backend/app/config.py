from pydantic import field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "sqlite:///./shopstream.db"
    secret_key: str
    gateway_secret: str
    access_token_expire_minutes: int = 60

    # "outbox" writes emails to a folder; "smtp" sends them through a mail server
    email_backend: str = "outbox"
    email_from: str = "ShopStream <no-reply@shopstream.local>"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""

    model_config = {"env_file": ".env"}

    @field_validator("secret_key", "gateway_secret")
    @classmethod
    def must_be_long_enough(cls, value: str) -> str:
        if len(value) < 32:
            raise ValueError("must be at least 32 characters long")
        return value


settings = Settings()