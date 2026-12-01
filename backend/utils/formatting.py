"""
Numeric and text formatting helpers for reports and exports.
"""

from typing import Any
import numpy as np


def format_number(val: Any, spec: str = ".4f", default: str = "N/A") -> str:
    """Format a numeric value safely for Word table cells, returning default for None/NaN/Inf."""
    if val is None:
        return default
    try:
        num = float(val)
    except (TypeError, ValueError):
        return default
    if np.isnan(num) or np.isinf(num):
        return default
    return format(num, spec)
