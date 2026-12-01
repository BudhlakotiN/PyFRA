"""
Dataset parsing, column detection, and DataFrame preparation helpers.
"""

import io
import os
from typing import Any, Dict, List, Optional, Tuple
import pandas as pd
from fastapi import HTTPException


DENSITY_ALIASES = frozenset(
    ["density", "prey_density", "n0", "n_0", "prey", "initial_density", "initial", "prey_density_n0"]
)
EATEN_ALIASES = frozenset(
    ["eaten", "consumed", "ne", "n_e", "prey_eaten", "killed", "eaten_count", "predated"]
)
ALIVE_ALIASES = frozenset(
    ["alive", "survived", "remaining", "surviving", "not_eaten", "noteaten"]
)
CLASS_ALIASES = frozenset(
    ["temp", "temperature", "stage", "group", "treatment", "species", "spp", "class", "predator", "sex", "stage_temp", "condition"]
)


def sort_class_values(values: Any) -> List[Any]:
    """Sort class/group values naturally (numeric values before strings)."""
    return sorted(values, key=lambda x: (isinstance(x, str), x))


def detect_columns(df: pd.DataFrame) -> Dict[str, Any]:
    """Automatically infer density, eaten, alive, and categorical grouping columns."""
    cols = list(df.columns)
    cols_lower = {c: str(c).strip().lower() for c in cols}

    density_candidates = [c for c, l in cols_lower.items() if l in DENSITY_ALIASES]
    density_col = density_candidates[0] if density_candidates else (cols[0] if len(cols) > 0 else "")

    eaten_candidates = [c for c, l in cols_lower.items() if l in EATEN_ALIASES]
    eaten_col = eaten_candidates[0] if eaten_candidates else (cols[1] if len(cols) > 1 else "")

    alive_candidates = [c for c, l in cols_lower.items() if l in ALIVE_ALIASES]
    alive_col = alive_candidates[0] if alive_candidates else (cols[2] if len(cols) > 2 else "")

    class_candidates = [c for c, l in cols_lower.items() if l in CLASS_ALIASES]
    class_col = class_candidates[0] if class_candidates else None

    all_class_cols = [c for c in cols if c not in [density_col, eaten_col, alive_col]]

    return {
        "density_col": density_col,
        "eaten_col": eaten_col,
        "alive_col": alive_col,
        "class_col": class_col,
        "all_class_cols": all_class_cols,
        "all_columns": cols,
    }


def parse_file_to_df(file_bytes: bytes, filename: str) -> pd.DataFrame:
    """Parse uploaded CSV, TXT, or Excel file bytes into a pandas DataFrame."""
    ext = os.path.splitext(filename)[1].lower()
    if ext in [".xlsx", ".xls"]:
        return pd.read_excel(io.BytesIO(file_bytes))
    if ext in [".csv", ".txt"]:
        try:
            return pd.read_csv(io.BytesIO(file_bytes))
        except Exception:
            return pd.read_csv(io.BytesIO(file_bytes), sep=None, engine="python")
    raise HTTPException(
        status_code=400,
        detail=f"Unsupported file format '{ext}'. Please upload .csv or .xlsx files.",
    )


def resolve_class_and_alive(
    df: pd.DataFrame,
    density_col: str,
    eaten_col: str,
    alive_col: Optional[str],
    class_col: Optional[str],
    computed_alive_name: str = "_alive",
) -> Tuple[pd.DataFrame, str, Optional[str], bool]:
    """
    Resolve effective alive and class columns on a copy of the DataFrame.
    Computes alive = density - eaten when no valid alive_col is present.
    """
    out_df = df.copy()
    has_class = bool(class_col and class_col in out_df.columns and class_col != "__all__")
    effective_class_col = class_col if has_class else None

    if alive_col and alive_col in out_df.columns:
        effective_alive_col = alive_col
    else:
        effective_alive_col = computed_alive_name
        out_df[effective_alive_col] = (
            pd.to_numeric(out_df[density_col], errors="coerce")
            - pd.to_numeric(out_df[eaten_col], errors="coerce")
        )

    return out_df, effective_alive_col, effective_class_col, has_class
