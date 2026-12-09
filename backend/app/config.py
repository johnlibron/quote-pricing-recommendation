from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR.parent / ".env", extra="ignore")

    database_url: str = f"sqlite:///{BACKEND_DIR / 'data' / 'quotes.db'}"
    model_path: Path = BACKEND_DIR / "data" / "model.pkl"
    web_origins: str = "http://localhost:3100"
    training_rows: int = 20_000
    training_seed: int = 7

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.web_origins.split(",") if o.strip()]


settings = Settings()
