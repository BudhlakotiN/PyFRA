"""
Basic statistical descriptive analyses and experimental balance audit.
"""

from typing import Any, Dict, Optional
import numpy as np
import pandas as pd

from backend.utils.data_parser import sort_class_values


def run_basic_descriptive_stats(
    df: pd.DataFrame,
    density_col: str,
    eaten_col: str,
    class_col: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Calculate central tendency, dispersion (Mean, Median, SD, SE, IQR, Min, Max),
    experimental totals, and cross-tabulation balance audit.
    """
    has_class = bool(class_col and class_col in df.columns and class_col != "__all__")
    classes = sort_class_values(df[class_col].unique()) if has_class else ["Overall"]

    total_offered = float(df[density_col].sum())
    total_eaten = float(df[eaten_col].sum())
    total_alive = total_offered - total_eaten
    global_prop_eaten = float(total_eaten / total_offered) if total_offered > 0 else 0.0

    densities = sorted(df[density_col].unique())
    replicate_matrix = {}
    all_reps = []

    for c in classes:
        sub = df[df[class_col] == c] if has_class else df
        replicate_matrix[str(c)] = {}
        for d in densities:
            count = int((sub[density_col] == d).sum())
            replicate_matrix[str(c)][str(d)] = count
            all_reps.append(count)

    min_rep = int(min(all_reps)) if len(all_reps) > 0 else 0
    max_rep = int(max(all_reps)) if len(all_reps) > 0 else 0
    is_balanced = bool(min_rep == max_rep and min_rep > 0)

    summary_rows = []
    for c in classes:
        sub_c = df[df[class_col] == c] if has_class else df
        for d in densities:
            cell = sub_c[sub_c[density_col] == d]
            n = len(cell)
            if n == 0:
                continue

            eaten_vals = cell[eaten_col].values
            prop_vals = eaten_vals / float(d)

            mean_eaten = float(np.mean(eaten_vals))
            median_eaten = float(np.median(eaten_vals))
            sd_eaten = float(np.std(eaten_vals, ddof=1)) if n > 1 else 0.0
            se_eaten = float(sd_eaten / np.sqrt(n)) if n > 0 else 0.0
            var_eaten = float(np.var(eaten_vals, ddof=1)) if n > 1 else 0.0

            q25, q75 = np.percentile(eaten_vals, [25, 75])
            iqr_eaten = float(q75 - q25)
            min_eaten = float(np.min(eaten_vals))
            max_eaten = float(np.max(eaten_vals))

            mean_prop = float(np.mean(prop_vals))
            sd_prop = float(np.std(prop_vals, ddof=1)) if n > 1 else 0.0

            summary_rows.append(
                {
                    "class": str(c),
                    "density": float(d),
                    "replicates": n,
                    "mean_eaten": mean_eaten,
                    "median_eaten": median_eaten,
                    "sd_eaten": sd_eaten,
                    "se_eaten": se_eaten,
                    "var_eaten": var_eaten,
                    "iqr_eaten": iqr_eaten,
                    "min_eaten": min_eaten,
                    "max_eaten": max_eaten,
                    "mean_prop_eaten": mean_prop,
                    "sd_prop_eaten": sd_prop,
                }
            )

    balance_text = (
        f"Balanced experimental design: exactly n = {min_rep} replicates across all {len(classes)} × {len(densities)} treatments."
        if is_balanced
        else f"Unbalanced design detected: replicate counts range from {min_rep} to {max_rep} across treatment cells."
    )

    return {
        "supported": True,
        "total_observations": len(df),
        "total_offered": total_offered,
        "total_eaten": total_eaten,
        "total_alive": total_alive,
        "global_consumption_ratio": global_prop_eaten,
        "is_balanced": is_balanced,
        "min_replicates": min_rep,
        "max_replicates": max_rep,
        "balance_summary": balance_text,
        "replicate_matrix": replicate_matrix,
        "densities": [float(d) for d in densities],
        "classes": [str(c) for c in classes],
        "summary_table": summary_rows,
    }
