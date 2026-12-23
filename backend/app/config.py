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


settings = Settings()