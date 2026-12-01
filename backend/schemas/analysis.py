"""
Request schemas for functional response and advanced statistical analyses.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class AnalysisRequest(BaseModel):
    """Payload for running the full functional response and advanced analysis pipeline."""

    data: List[Dict[str, Any]]
    density_col: str = "density"
    eaten_col: str = "eaten"
    alive_col: Optional[str] = "alive"
    class_col: Optional[str] = "Temp"
    time_T: float = 1.0
    n_boot: int = 999
    seed: int = 123
    selected_models: List[str] = Field(
        default_factory=lambda: ["typeI", "rogersII", "hollingsII", "hassIII", "hassIIInr"]
    )


class TPCRequest(BaseModel):
    """Payload for Thermal Performance Curve (TPC) and FRR analyses."""

    table2_params: List[Dict[str, Any]]


class GoodnessOfFitRequest(BaseModel):
    """Payload for observed vs. theoretical Chi-square goodness-of-fit testing."""

    data: List[Dict[str, Any]]
    density_col: str = "density"
    eaten_col: str = "eaten"
    class_col: Optional[str] = "Temp"
    table2_params: List[Dict[str, Any]]
    time_T: float = 1.0
