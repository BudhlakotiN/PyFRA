"""
Advanced assumption diagnostics: overdispersion, marginal consumption, outliers, normality, and contrast odds ratios.
"""

from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
from scipy import stats

from backend.utils.data_parser import sort_class_values


def _compute_overdispersion(
    df: pd.DataFrame,
    classes: List[Any],
    densities: List[Any],
    density_col: str,
    eaten_col: str,
    class_col: Optional[str],
    has_class: bool,
) -> Tuple[List[Dict[str, Any]], float, str]:
    overdispersion_table = []
    all_phis = []

    for c in classes:
        sub = df[df[class_col] == c] if has_class else df
        for d in densities:
            cell = sub[sub[density_col] == d]
            n = len(cell)
            if n <= 1:
                continue

            eaten = cell[eaten_col].values
            s2 = float(np.var(eaten, ddof=1))
            p_bar = float(np.mean(eaten)) / float(d)
            binom_var = float(d * p_bar * (1.0 - p_bar))

            if binom_var > 1e-6:
                phi = float(s2 / binom_var)
                all_phis.append(phi)
                if phi > 1.2:
                    diag = "Overdispersed"
                elif phi < 0.8:
                    diag = "Underdispersed"
                else:
                    diag = "Equidispersed (Standard Binomial)"
            else:
                phi = 1.0
                diag = "Zero/Total Predation (Deterministic)"

            overdispersion_table.append(
                {
                    "class": str(c),
                    "density": float(d),
                    "n": n,
                    "sample_var": s2,
                    "binomial_var": binom_var,
                    "dispersion_ratio_phi": phi,
                    "diagnosis": diag,
                }
            )

    mean_phi = float(np.mean(all_phis)) if len(all_phis) > 0 else 1.0
    if mean_phi > 1.2:
        disp_summary = (
            f"Overdispersion detected (Mean φ = {mean_phi:.2f} > 1.2). "
            "Prey consumption variance exceeds standard binomial expectations, recommending Quasibinomial GLM or random effects."
        )
    elif mean_phi < 0.8:
        disp_summary = (
            f"Underdispersion detected (Mean φ = {mean_phi:.2f} < 0.8). "
            "Variance is more uniform than expected for independent binomial trials."
        )
    else:
        disp_summary = (
            f"Standard binomial dispersion validated (Mean φ = {mean_phi:.2f} ≈ 1.0). "
            "Variance assumption holds for MLE curve fitting."
        )

    return overdispersion_table, mean_phi, disp_summary


def _compute_marginal_consumption(
    df: pd.DataFrame,
    classes: List[Any],
    densities: List[Any],
    density_col: str,
    eaten_col: str,
    class_col: Optional[str],
    has_class: bool,
) -> List[Dict[str, Any]]:
    marginal_table = []
    for c in classes:
        sub = df[df[class_col] == c] if has_class else df
        means = []
        props = []
        for d in densities:
            cell = sub[sub[density_col] == d]
            m = float(cell[eaten_col].mean()) if len(cell) > 0 else 0.0
            means.append(m)
            props.append(m / float(d) if d > 0 else 0.0)

        for i in range(len(densities)):
            d_curr = densities[i]
            m_curr = means[i]
            p_curr = props[i]

            if i == 0:
                delta_d = float(d_curr)
                delta_m = m_curr
                slope = m_curr / float(d_curr) if d_curr > 0 else 0.0
                prop_change = 0.0
            else:
                delta_d = float(d_curr - densities[i - 1])
                delta_m = m_curr - means[i - 1]
                slope = delta_m / delta_d if delta_d > 0 else 0.0
                prop_change = (
                    float(((p_curr - props[i - 1]) / props[i - 1]) * 100.0)
                    if props[i - 1] > 0
                    else 0.0
                )

            marginal_table.append(
                {
                    "class": str(c),
                    "density": float(d_curr),
                    "mean_eaten": m_curr,
                    "proportion_eaten": p_curr,
                    "delta_density": delta_d,
                    "delta_eaten": delta_m,
                    "marginal_gain_slope": slope,
                    "pct_drop_proportion": prop_change,
                }
            )
    return marginal_table


def _compute_outliers_and_boundaries(
    df: pd.DataFrame,
    classes: List[Any],
    densities: List[Any],
    density_col: str,
    eaten_col: str,
    alive_col: str,
    class_col: Optional[str],
    has_class: bool,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    outliers = []
    boundary_violations = []

    for idx, row in df.iterrows():
        d = row[density_col]
        e = row[eaten_col]
        a = row[alive_col] if alive_col in df.columns else (d - e)
        cls_val = str(row[class_col]) if has_class else "Overall"

        if e < 0 or e > d or (e + a) != d:
            boundary_violations.append(
                {
                    "row_index": int(idx) + 1,
                    "class": cls_val,
                    "density": float(d),
                    "eaten": float(e),
                    "alive": float(a),
                    "violation": "Mathematical violation: eaten < 0, eaten > density, or eaten + alive != density",
                }
            )

    for c in classes:
        sub = df[df[class_col] == c] if has_class else df
        for d in densities:
            cell = sub[sub[density_col] == d]
            if len(cell) >= 4:
                vals = cell[eaten_col].values
                q25, q75 = np.percentile(vals, [25, 75])
                iqr = q75 - q25
                lower_b = q25 - 1.5 * iqr
                upper_b = q75 + 1.5 * iqr

                for idx, row in cell.iterrows():
                    e = row[eaten_col]
                    if e < lower_b or e > upper_b:
                        outliers.append(
                            {
                                "row_index": int(idx) + 1,
                                "class": str(c),
                                "density": float(d),
                                "eaten": float(e),
                                "iqr_range": f"[{lower_b:.1f}, {upper_b:.1f}]",
                                "type": "Mild Outlier (Tukey 1.5x IQR)",
                            }
                        )

    return outliers, boundary_violations


def _compute_normality(
    df: pd.DataFrame,
    classes: List[Any],
    densities: List[Any],
    density_col: str,
    eaten_col: str,
    class_col: Optional[str],
    has_class: bool,
) -> List[Dict[str, Any]]:
    normality_table = []
    for c in classes:
        sub = df[df[class_col] == c] if has_class else df
        for d in densities:
            cell = sub[sub[density_col] == d]
            vals = cell[eaten_col].values
            if len(vals) >= 3 and np.std(vals) > 0:
                stat_w, p_w = stats.shapiro(vals)
                skew_val = float(stats.skew(vals))
                kurt_val = float(stats.kurtosis(vals))
            else:
                stat_w, p_w, skew_val, kurt_val = np.nan, np.nan, 0.0, 0.0

            normality_table.append(
                {
                    "class": str(c),
                    "density": float(d),
                    "n": len(vals),
                    "shapiro_w": float(stat_w),
                    "p_value": float(p_w),
                    "skewness": skew_val,
                    "kurtosis": kurt_val,
                    "is_normal": bool(p_w > 0.05) if not np.isnan(p_w) else True,
                }
            )
    return normality_table


def _compute_contrast_pairs(
    df: pd.DataFrame,
    classes: List[Any],
    density_col: str,
    eaten_col: str,
    alive_col: str,
    class_col: Optional[str],
    has_class: bool,
) -> List[Dict[str, Any]]:
    contrast_pairs = []
    if not (has_class and len(classes) > 1):
        return contrast_pairs

    for i in range(len(classes)):
        for j in range(i + 1, len(classes)):
            c1, c2 = classes[i], classes[j]
            sub1 = df[df[class_col] == c1]
            sub2 = df[df[class_col] == c2]

            e1 = float(sub1[eaten_col].sum())
            a1 = float(
                sub1[alive_col].sum()
                if alive_col in df.columns
                else (sub1[density_col].sum() - sub1[eaten_col].sum())
            )
            e2 = float(sub2[eaten_col].sum())
            a2 = float(
                sub2[alive_col].sum()
                if alive_col in df.columns
                else (sub2[density_col].sum() - sub2[eaten_col].sum())
            )

            if a1 > 0 and e2 > 0 and a2 > 0:
                odds1 = e1 / a1
                odds2 = e2 / a2
                odds_ratio = odds1 / odds2
                se_ln_or = np.sqrt(1.0 / e1 + 1.0 / a1 + 1.0 / e2 + 1.0 / a2)
                ci_l = float(np.exp(np.log(odds_ratio) - 1.96 * se_ln_or))
                ci_u = float(np.exp(np.log(odds_ratio) + 1.96 * se_ln_or))
                p_or = float(2.0 * (1.0 - stats.norm.cdf(abs(np.log(odds_ratio)) / se_ln_or)))
            else:
                odds_ratio, ci_l, ci_u, p_or = np.nan, np.nan, np.nan, np.nan

            contrast_pairs.append(
                {
                    "comparison": f"{c1} vs {c2}",
                    "odds_ratio": float(odds_ratio),
                    "ci_lower": ci_l,
                    "ci_upper": ci_u,
                    "p_value": p_or,
                    "significant": bool(p_or < 0.05) if not np.isnan(p_or) else False,
                }
            )
    return contrast_pairs


def run_advanced_diagnostics(
    df: pd.DataFrame,
    density_col: str,
    eaten_col: str,
    alive_col: str,
    class_col: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Compute Binomial Overdispersion (phi), Marginal Consumption (Delta Ne / Delta N0),
    Tukey IQR Outlier Audits, Shapiro-Wilk Normality diagnostics, and Odds-Ratio Contrasts.
    """
    has_class = bool(class_col and class_col in df.columns and class_col != "__all__")
    classes = sort_class_values(df[class_col].unique()) if has_class else ["Overall"]
    densities = sorted(df[density_col].unique())

    overdispersion_table, mean_phi, disp_summary = _compute_overdispersion(
        df, classes, densities, density_col, eaten_col, class_col, has_class
    )
    marginal_table = _compute_marginal_consumption(
        df, classes, densities, density_col, eaten_col, class_col, has_class
    )
    outliers, boundary_violations = _compute_outliers_and_boundaries(
        df, classes, densities, density_col, eaten_col, alive_col, class_col, has_class
    )
    normality_table = _compute_normality(
        df, classes, densities, density_col, eaten_col, class_col, has_class
    )
    contrast_pairs = _compute_contrast_pairs(
        df, classes, density_col, eaten_col, alive_col, class_col, has_class
    )

    return {
        "supported": True,
        "mean_phi": mean_phi,
        "dispersion_summary": disp_summary,
        "overdispersion_table": overdispersion_table,
        "marginal_consumption_table": marginal_table,
        "outliers_found": len(outliers),
        "outlier_trials": outliers,
        "boundary_violations": boundary_violations,
        "normality_table": normality_table,
        "contrast_pairs": contrast_pairs,
    }
