"""
Health check endpoint router.
"""

from fastapi import APIRouter

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health():
    return {"status": "healthy", "service": "Functional Response Analysis Backend"}
