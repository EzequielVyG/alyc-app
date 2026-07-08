from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    iol_username: str = ""
    iol_password: str = ""
    db_path: str = "portfolio.db"
    secret_key: str = "changeme-in-production-use-a-long-random-string"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days

    class Config:
        env_file = ".env"

settings = Settings()
