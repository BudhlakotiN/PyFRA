"""
Functional Response Ratio (FRR = a / Th) predation efficiency ranking (Xue et al., 2025).
"""

from typing import Any, Dict, List
import numpy as np


def run_frr_analysis(table2_params: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Compute Functional Response Ratio (FRR = a / Th), standard errors via the Delta method,
    95% confidence intervals, and efficiency rankings across all treatments.
    """
    results = []
    max_frr = 0.0

    for item in table2_params:
        cls_name = str(item.get("class", ""))
        a = float(item.get("a_estimate", 0.0))
        a_se = float(item.get("a_se", 0.0))
        h = float(item.get("h_estimate", 0.0))
        h_se = float(item.get("h_se", 0.0))

        if h > 0:
            frr = a / h
            frr_var = ((1.0 / h) ** 2) * (a_se**2) + ((a / (h**2)) ** 2) * (h_se**2)
            frr_se = float(np.sqrt(max(0.0, frr_var)))
            ci_lower = max(0.0, frr - 1.96 * frr_se)
            ci_upper = frr + 1.96 * frr_se
        else:
            frr = np.nan
            frr_se = np.nan
            ci_lower = np.nan
            ci_upper = np.nan

        if not np.isnan(frr) and frr > max_frr:
            max_frr = frr

        results.append(
            {
                "class": cls_name,
                "a": a,
                "a_se": a_se,
                "h": h,
                "h_se": h_se,
                "frr": frr,
                "frr_se": frr_se,
                "ci_lower": ci_lower,
                "ci_upper": ci_upper,
                "feed_rate": float(item.get("max_feeding_rate", 0.0)),
            }
        )

    results.sort(key=lambda x: -1 if np.isnan(x["frr"]) else x["frr"], reverse=True)

    ranking_table = []
    for rank, item in enumerate(results, start=1):
        rel_efficiency = (
            float((item["frr"] / max_frr) * 100.0)
            if max_frr > 0 and not np.isnan(item["frr"])
            else 0.0
        )
        ranking_table.append({"rank": rank, **item, "relative_efficiency_pct": rel_efficiency})

    best_grp = ranking_table[0]["class"] if len(ranking_table) > 0 else "N/A"
    best_frr = ranking_table[0]["frr"] if len(ranking_table) > 0 else 0.0

    interpretation = (
        f"Comparative predation efficiency analysis ranks '{best_grp}' highest with an FRR efficiency index of {best_frr:.2f} (a/Th). "
        "Groups with higher FRR combine high attack rates with short handling times, delivering superior biocontrol capacity."
    )

    return {
        "supported": True,
        "ranking_table": ranking_table,
        "best_group": best_grp,
        "max_frr": max_frr,
        "interpretation": interpretation,
    }
