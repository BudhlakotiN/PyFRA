"""
Global Extra Sum-of-Squares F-Test and Likelihood Ratio Test (Xue et al., 2025).
"""

from typing import Any, Dict, Optional
import numpy as np
import pandas as pd
from scipy import stats

from backend.analysis.core import frair_fit, rogersII_fun
from backend.utils.data_parser import sort_class_values


def run_global_f_test(
    df: pd.DataFrame,
    density_col: str,
    eaten_col: str,
    class_col: str,
    time_T: float = 1.0,
    unpooled_fits: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Test whether attack rate (a) or handling time (Th) differ globally across
    all classes (species or temperatures) simultaneously by comparing pooled vs. unpooled Rogers II fits.
    """
    if not class_col or class_col not in df.columns or df[class_col].nunique() < 2:
        return {
            "supported": False,
            "reason": "Global F-test requires at least 2 distinct groups in the grouping factor.",
        }

    classes = sort_class_values(df[class_col].unique())
    k = len(classes)
    n_total = len(df)

    try:
        pooled_fit = frair_fit(
            df,
            response="rogersII",
            density_col=density_col,
            eaten_col=eaten_col,
            start={"a": 0.5, "h": 0.08},
            fixed={"T": time_T},
        )
        a_pool = float(pooled_fit.params["a"])
        h_pool = float(pooled_fit.params["h"])
        minus2ll_pool = float(pooled_fit.minus2ll)
        aic_pool = float(pooled_fit.aic)
    except Exception as e:
        return {"supported": False, "reason": f"Failed to fit pooled model: {str(e)}"}

    pred_pool = rogersII_fun(df[density_col].values, a_pool, h_pool, T=time_T)
    ss_pool = float(np.sum((df[eaten_col].values - pred_pool) ** 2))
    df_pool = n_total - 2

    ss_unpool_sum = 0.0
    minus2ll_unpool_sum = 0.0
    group_stats = []

    grid_x = np.linspace(0.5, float(df[density_col].max()) * 1.05, 120).tolist()
    pooled_curve = {
        "x": grid_x,
        "y": rogersII_fun(np.array(grid_x), a_pool, h_pool, T=time_T).tolist(),
    }
    unpooled_curves = {}

    for c in classes:
        sub = df[df[class_col] == c]
        sub_n = len(sub)
        try:
            if unpooled_fits and str(c) in unpooled_fits:
                fit_c = unpooled_fits[str(c)]
            else:
                fit_c = frair_fit(
                    sub,
                    response="rogersII",
                    density_col=density_col,
                    eaten_col=eaten_col,
                    start={"a": 0.5, "h": 0.08},
                    fixed={"T": time_T},
                )

            a_c = float(fit_c.params["a"])
            h_c = float(fit_c.params["h"])
            m2ll_c = float(fit_c.minus2ll)
            pred_c = rogersII_fun(sub[density_col].values, a_c, h_c, T=time_T)
            ss_c = float(np.sum((sub[eaten_col].values - pred_c) ** 2))

            ss_unpool_sum += ss_c
            minus2ll_unpool_sum += m2ll_c

            unpooled_curves[str(c)] = {
                "x": grid_x,
                "y": rogersII_fun(np.array(grid_x), a_c, h_c, T=time_T).tolist(),
            }

            group_stats.append(
                {
                    "class": str(c),
                    "n": sub_n,
                    "a_est": a_c,
                    "h_est": h_c,
                    "ss_resid": ss_c,
                    "minus2logL": m2ll_c,
                }
            )
        except Exception as e:
            return {"supported": False, "reason": f"Failed to fit group '{c}': {str(e)}"}

    df_unpool = n_total - (2 * k)
    delta_ss = ss_pool - ss_unpool_sum
    delta_df = df_pool - df_unpool

    if df_unpool > 0 and ss_unpool_sum > 0:
        f_stat = float((delta_ss / delta_df) / (ss_unpool_sum / df_unpool))
        p_val_f = float(1.0 - stats.f.cdf(f_stat, delta_df, df_unpool))
    else:
        f_stat = np.nan
        p_val_f = np.nan

    delta_dev = max(0.0, minus2ll_pool - minus2ll_unpool_sum)
    p_val_lrt = float(1.0 - stats.chi2.cdf(delta_dev, delta_df))

    is_significant = bool(p_val_f < 0.05) if not np.isnan(p_val_f) else False
    interpretation = (
        f"Significant global difference detected across treatments (F({delta_df}, {df_unpool}) = {f_stat:.3f}, P = {p_val_f:.4e}). "
        "The hypothesis of a single shared functional response curve is rejected; predation rates and handling times differ significantly among groups."
        if is_significant
        else f"No statistically significant global difference across treatments (F({delta_df}, {df_unpool}) = {f_stat:.3f}, P = {p_val_f:.4f}). "
        "A pooled, shared functional response curve adequately describes all groups."
    )

    return {
        "supported": True,
        "n_total": n_total,
        "k_groups": k,
        "classes": [str(c) for c in classes],
        "pooled_params": {
            "a": a_pool,
            "h": h_pool,
            "ss_resid": ss_pool,
            "df": df_pool,
            "minus2ll": minus2ll_pool,
            "aic": aic_pool,
        },
        "unpooled_total": {
            "ss_resid": ss_unpool_sum,
            "df": df_unpool,
            "minus2ll": minus2ll_unpool_sum,
        },
        "group_stats": group_stats,
        "f_test": {
            "f_statistic": f_stat,
            "df_num": delta_df,
            "df_denom": df_unpool,
            "p_value": p_val_f,
            "delta_ss": delta_ss,
            "is_significant": is_significant,
        },
        "lrt": {
            "chi2_stat": delta_dev,
            "df": delta_df,
            "p_value": p_val_lrt,
        },
        "interpretation": interpretation,
        "plot_data": {
            "pooled_curve": pooled_curve,
            "unpooled_curves": unpooled_curves,
        },
    }
