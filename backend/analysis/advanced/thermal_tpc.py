"""
Thermal Performance Curve (TPC) and Topt modeling (Wang et al., 2019).
"""

from typing import Any, Dict, List, Tuple
import numpy as np


def _fit_quadratic_tpc(temps: np.ndarray, values: np.ndarray) -> Tuple[np.ndarray, float, float, float]:
    """Fit a quadratic polynomial and extract thermal optimum, peak value, and R²."""
    poly = np.polyfit(temps, values, 2)
    if poly[0] < 0:
        t_opt = -poly[1] / (2.0 * poly[0])
        val_max = float(np.polyval(poly, t_opt))
    else:
        idx_max = int(np.argmax(values))
        t_opt = float(temps[idx_max])
        val_max = float(values[idx_max])

    preds = np.polyval(poly, temps)
    ss_tot = np.sum((values - np.mean(values)) ** 2)
    r2 = float(1.0 - np.sum((values - preds) ** 2) / ss_tot) if ss_tot > 0 else 0.0
    return poly, float(t_opt), val_max, r2


def run_thermal_tpc(table2_params: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Fit quadratic Thermal Performance Curves to attack rate (a) and feeding capacity (1/Th)
    across temperature treatments to determine Topt and maximum predatory performance.
    Requires at least 3 numeric temperature levels.
    """
    valid_entries = []
    for item in table2_params:
        cls_val = item.get("class", "")
        try:
            temp_num = float(cls_val)
            valid_entries.append(
                {
                    "temp": temp_num,
                    "a": float(item.get("a_estimate", np.nan)),
                    "a_se": float(item.get("a_se", 0.0)),
                    "h": float(item.get("h_estimate", np.nan)),
                    "h_se": float(item.get("h_se", 0.0)),
                    "feed_rate": float(item.get("max_feeding_rate", np.nan)),
                }
            )
        except ValueError:
            continue

    if len(valid_entries) < 3:
        return {
            "supported": False,
            "reason": f"Thermal Performance Curve modeling requires at least 3 numeric temperature groups. Found {len(valid_entries)}.",
        }

    valid_entries.sort(key=lambda x: x["temp"])
    temps = np.array([e["temp"] for e in valid_entries])
    a_vals = np.array([e["a"] for e in valid_entries])
    feed_vals = np.array([e["feed_rate"] for e in valid_entries])

    poly_a, t_opt_a, a_max, r2_a = _fit_quadratic_tpc(temps, a_vals)
    poly_feed, t_opt_feed, feed_max, r2_feed = _fit_quadratic_tpc(temps, feed_vals)

    t_min = float(min(temps)) - 2.0
    t_max = float(max(temps)) + 2.0
    t_grid = np.linspace(t_min, t_max, 100)
    curve_a = np.clip(np.polyval(poly_a, t_grid), 0, None).tolist()
    curve_feed = np.clip(np.polyval(poly_feed, t_grid), 0, None).tolist()

    interpretation = (
        f"Thermal performance modeling reveals an optimal temperature for attack rate (T_opt,a) of {t_opt_a:.1f}°C (a_max = {a_max:.4f}, R² = {r2_a:.3f}) "
        f"and optimal temperature for maximum feeding capacity (T_opt,feed) of {t_opt_feed:.1f}°C ({feed_max:.1f} prey/day, R² = {r2_feed:.3f})."
    )

    data_points = [
        {
            "temp": e["temp"],
            "a": e["a"],
            "a_se": e["a_se"],
            "feed_rate": e["feed_rate"],
            "fitted_a": float(np.polyval(poly_a, e["temp"])),
            "fitted_feed": float(np.polyval(poly_feed, e["temp"])),
        }
        for e in valid_entries
    ]

    return {
        "supported": True,
        "temps": temps.tolist(),
        "t_opt_a": t_opt_a,
        "a_max": a_max,
        "r2_a": r2_a,
        "t_opt_feed": t_opt_feed,
        "feed_max": feed_max,
        "r2_feed": r2_feed,
        "interpretation": interpretation,
        "data_points": data_points,
        "plot_data": {
            "t_grid": t_grid.tolist(),
            "curve_a": curve_a,
            "curve_feed": curve_feed,
        },
    }
