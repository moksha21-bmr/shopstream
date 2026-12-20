from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "sqlite:///./shopstream.db"
    secret_key: str
    gateway_secret: str
    access_token_expire_minutes: int = 60

    model_config = {"env_file": ".env"}


settings = Settings()