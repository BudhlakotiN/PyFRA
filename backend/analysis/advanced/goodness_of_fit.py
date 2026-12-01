"""
Observed vs. theoretical Chi-Square goodness-of-fit test (Wang et al., 2019).
"""

from typing import Any, Dict, List
import numpy as np
import pandas as pd
from scipy import stats

from backend.analysis.core import rogersII_fun
from backend.utils.data_parser import sort_class_values


def run_chi_square_goodness_of_fit(
    df: pd.DataFrame,
    density_col: str,
    eaten_col: str,
    class_col: str,
    table2_params: List[Dict[str, Any]],
    time_T: float = 1.0,
) -> Dict[str, Any]:
    """
    Evaluate whether empirical feeding numbers at each density level deviate
    significantly from theoretical Rogers Type II predictions:
    chi2 = sum((Observed - Expected)^2 / Expected).
    """
    has_class = bool(class_col and class_col in df.columns)
    classes = sort_class_values(df[class_col].unique()) if has_class else ["Overall"]
    fits_dict = {str(item["class"]): item for item in table2_params}

    results_by_class = {}

    for c in classes:
        sub = df[df[class_col] == c] if has_class else df
        c_str = str(c)

        if c_str not in fits_dict:
            continue

        a = fits_dict[c_str]["a_estimate"]
        h = fits_dict[c_str]["h_estimate"]

        dens_groups = sorted(sub[density_col].unique())
        density_breakdown = []
        chi2_sum = 0.0
        all_obs_c = []
        all_exp_c = []

        for d in dens_groups:
            d_sub = sub[sub[density_col] == d]
            n_rep = len(d_sub)
            obs_eaten = float(d_sub[eaten_col].sum())
            mean_obs = float(d_sub[eaten_col].mean())

            exp_per_rep = float(rogersII_fun(np.array([d]), a, h, T=time_T)[0])
            exp_eaten = exp_per_rep * n_rep

            dev = (obs_eaten - exp_eaten) ** 2 / exp_eaten if exp_eaten > 0 else 0.0
            chi2_sum += dev

            all_obs_c.append(obs_eaten)
            all_exp_c.append(exp_eaten)

            density_breakdown.append(
                {
                    "density": float(d),
                    "replicates": n_rep,
                    "total_observed": obs_eaten,
                    "mean_observed": mean_obs,
                    "total_expected": exp_eaten,
                    "mean_expected": exp_per_rep,
                    "chi2_contribution": dev,
                    "pct_residual": float(((obs_eaten - exp_eaten) / exp_eaten) * 100.0)
                    if exp_eaten > 0
                    else 0.0,
                }
            )

        df_chi2 = max(1, len(dens_groups) - 2)
        p_val = float(1.0 - stats.chi2.cdf(chi2_sum, df_chi2))

        ss_res = np.sum((np.array(all_obs_c) - np.array(all_exp_c)) ** 2)
        ss_tot = np.sum((np.array(all_obs_c) - np.mean(all_obs_c)) ** 2)
        r2_fit = float(1.0 - (ss_res / ss_tot)) if ss_tot > 0 else 1.0

        rmse = float(np.sqrt(np.mean((np.array(all_obs_c) - np.array(all_exp_c)) ** 2)))
        mae = float(np.mean(np.abs(np.array(all_obs_c) - np.array(all_exp_c))))

        results_by_class[c_str] = {
            "class": c_str,
            "chi2_stat": chi2_sum,
            "df": df_chi2,
            "p_value": p_val,
            "is_valid_fit": bool(p_val > 0.05),
            "r2": r2_fit,
            "rmse": rmse,
            "mae": mae,
            "density_breakdown": density_breakdown,
        }

    overall_chi2 = sum(r["chi2_stat"] for r in results_by_class.values())
    overall_df = sum(r["df"] for r in results_by_class.values())
    overall_p = float(1.0 - stats.chi2.cdf(overall_chi2, max(1, overall_df)))

    interpretation = (
        f"Goodness-of-fit validation (χ² = {overall_chi2:.3f}, df = {overall_df}, P = {overall_p:.4f}) confirms that "
        "Rogers' random predator equation provides an excellent empirical fit across all tested prey densities (P > 0.05 indicates no significant deviation between observed and expected predation)."
        if overall_p > 0.05
        else f"Goodness-of-fit validation shows significant deviation at some density steps (χ² = {overall_chi2:.3f}, P = {overall_p:.4e}). "
        "Check individual density residuals for saturation bottlenecks or prey handling anomalies."
    )

    return {
        "supported": True,
        "overall_chi2": overall_chi2,
        "overall_df": overall_df,
        "overall_p": overall_p,
        "is_valid_fit": bool(overall_p > 0.05),
        "results_by_class": results_by_class,
        "interpretation": interpretation,
    }
