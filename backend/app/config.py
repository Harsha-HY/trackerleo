from functools import lru_cache
import os
from pathlib import Path
from typing import List
from dotenv import load_dotenv

# Load backend/.env explicitly without exposing values in logs
_BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BACKEND_DIR / ".env", override=False)


class Settings:
    def __init__(self) -> None:
        raw_multi_keys = os.getenv("GEMINI_API_KEYS", "")
        single_key = os.getenv("GEMINI_API_KEY", "").strip()
        parsed_keys: List[str] = []
        for candidate in [*raw_multi_keys.split(","), single_key]:
            cleaned = candidate.strip()
            if cleaned and cleaned not in parsed_keys:
                parsed_keys.append(cleaned)
        self.gemini_api_keys: List[str] = parsed_keys
        self.gemini_api_key: str = parsed_keys[0] if parsed_keys else ""
        self.gemini_model: str = (
            os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
            or "gemini-3.5-flash-lite"
        )
        raw_fallbacks = os.getenv(
            "GEMINI_FALLBACK_MODELS",
            "gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.1-flash-lite,gemini-3.5-flash,gemini-3.8-flash,gemini-4-hydrogen",
        )
        self.gemini_fallback_models: List[str] = [
            m.strip() for m in raw_fallbacks.split(",") if m.strip()
        ]
        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,https://newleo.vercel.app,https://leoaxis-lead.embarko.app",
        )
        self.cors_origins: List[str] = [
            o.strip() for o in raw_origins.split(",") if o.strip()
        ]
        self.rate_limit_requests: int = max(1, int(os.getenv("RATE_LIMIT_REQUESTS", "30")))
        self.rate_limit_window_seconds: int = max(
            1, int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60"))
        )
        self.gemini_timeout_seconds: float = max(
            5.0, float(os.getenv("GEMINI_TIMEOUT_SECONDS", "25"))
        )
        self.google_maps_api_key: str = os.getenv("GOOGLE_MAPS_API_KEY", "").strip()
        self.geoapify_api_key: str = os.getenv("GEOAPIFY_API_KEY", "").strip()
        self.tomtom_api_key: str = os.getenv("TOMTOM_API_KEY", "").strip()
        self.places_timeout_seconds: float = max(
            5.0, float(os.getenv("PLACES_TIMEOUT_SECONDS", "20"))
        )
        self.places_max_pages: int = max(
            1, min(3, int(os.getenv("PLACES_MAX_PAGES", "3")))
        )
        self.dashboard_auth_email: str = os.getenv("DASHBOARD_AUTH_EMAIL", "").strip().lower()
        self.dashboard_auth_password: str = os.getenv("DASHBOARD_AUTH_PASSWORD", "")
        self.dashboard_auth_secret: str = os.getenv("DASHBOARD_AUTH_SECRET", "").strip()

    @property
    def is_gemini_configured(self) -> bool:
        return len(self.gemini_api_keys) > 0

    @property
    def active_places_provider(self) -> str:
        if self.google_maps_api_key:
            return "google_places"
        if self.geoapify_api_key:
            return "geoapify"
        if self.tomtom_api_key:
            return "tomtom"
        return "none"

    @property
    def is_places_configured(self) -> bool:
        return self.active_places_provider != "none"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
