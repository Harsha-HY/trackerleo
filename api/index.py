import sys
from pathlib import Path

# Make backend/app importable when deployed as a Vercel Python Serverless Function
_ROOT = Path(__file__).resolve().parent.parent
_BACKEND = _ROOT / "backend"
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

from app.main import app  # noqa: E402, F401
