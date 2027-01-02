import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'familyroots.db'}")
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-secret-change-in-production-familyroots-2026")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", str(60 * 24 * 7)))

CORS_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

CORS_ORIGIN_REGEX = (
    os.getenv(
        "CORS_ORIGIN_REGEX",
        r"^https://shahjainam7-familytree(-[a-z0-9-]+)?\.vercel\.app$",
    ).strip()
    or None
)

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Email configuration: Brevo HTTPS API (preferred on Render) with Google SMTP fallback.
# When neither is configured, emails are logged to the backend console.
APP_BASE_URL = os.getenv("APP_BASE_URL", "http://localhost:5173").rstrip("/")

# Brevo (https://www.brevo.com) — works on Render free tier over HTTPS (port 443).
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
BREVO_FROM_EMAIL = (
    os.getenv("BREVO_FROM_EMAIL", "").strip()
    or os.getenv("SMTP_FROM_EMAIL", os.getenv("SMTP_USERNAME", "")).strip()
)
BREVO_FROM_NAME = (
    os.getenv("BREVO_FROM_NAME", "").strip()
    or os.getenv("SMTP_FROM_NAME", "FamilyRoots").strip()
)

# Google SMTP fallback (works locally; blocked on Render free tier).
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", SMTP_USERNAME).strip()
SMTP_FROM_NAME = os.getenv("SMTP_FROM_NAME", "FamilyRoots").strip()
SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() != "false"
