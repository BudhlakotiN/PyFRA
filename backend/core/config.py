"""
Application configuration, paths, and CORS settings.
"""

from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
DATA_DIR = BACKEND_DIR / "data"
SAMPLE_DATA_PATH = DATA_DIR / "CombinedData.csv"
LEGACY_SAMPLE_DATA_PATH = ROOT_DIR / "CombinedData.csv"
FRONTEND_DIST_DIR = ROOT_DIR / "frontend" / "dist"

APP_TITLE = "Functional Response Analysis API"
APP_DESCRIPTION = "Scientific API for predation functional response analysis (PyFrair)"
APP_VERSION = "1.0.0"

CORS_ORIGINS = ["*"]
