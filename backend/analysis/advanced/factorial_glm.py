"""
Multi-factor factorial Binomial GLM analysis (Feng et al., 2018; Michaelides et al., 2017).
"""

from typing import Any, Dict, Optional
import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.api as sm
import statsmodels.formula.api as smf

from backend.utils.data_parser import sort_class_values


def run_factorial_glm(
    df: pd.DataFrame,
    density_col: str,
    eaten_col: str,
    alive_col: str,
    class_col: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Fit Binomial Logistic GLM with interaction terms to evaluate main effects and interactions:
    logit(P) = beta0 + beta1*density + beta2*treatment + beta3*(density x treatment).
    """
    has_class = bool(
        class_col and class_col in df.columns and class_col != "__all__" and df[class_col].nunique() > 1
    )

    sub_df = df.copy()
    sub_df[density_col] = pd.to_numeric(sub_df[density_col], errors="coerce")
    sub_df[eaten_col] = pd.to_numeric(sub_df[eaten_col], errors="coerce")
    sub_df[alive_col] = pd.to_numeric(sub_df[alive_col], errors="coerce")
    sub_df = sub_df.dropna(subset=[density_col, eaten_col, alive_col])

    y_mat = np.column_stack([sub_df[eaten_col].values, sub_df[alive_col].values])

    try:
        if has_class:
            if sub_df.groupby(class_col, observed=False)[density_col].nunique().max() < 2:
                return {
                    "supported": False,
                    "reason": (
                        f"Factorial GLM requires prey density ({density_col}) to vary within at least one "
                        f"'{class_col}' group; currently density is constant within every group."
                    ),
                }

            classes = sort_class_values(sub_df[class_col].unique())
            sub_df["_grp"] = pd.Categorical(sub_df[class_col], categories=classes)
            # Use safe internal column names so user column names with spaces/symbols don't break Patsy
            sub_df["_density"] = sub_df[density_col]
            sub_df["_eaten"] = sub_df[eaten_col]
            sub_df["_alive"] = sub_df[alive_col]

            model_full = smf.glm(
                formula="np.column_stack([_eaten, _alive]) ~ _density * C(_grp)",
                data=sub_df,
                family=sm.families.Binomial(),
            ).fit()

            model_null = smf.glm(
                formula="np.column_stack([_eaten, _alive]) ~ 1",
                data=sub_df,
                family=sm.families.Binomial(),
            ).fit()

            model_main = smf.glm(
                formula="np.column_stack([_eaten, _alive]) ~ _density + C(_grp)",
                data=sub_df,
                family=sm.families.Binomial(),
            ).fit()

            model_dens = smf.glm(
                formula="np.column_stack([_eaten, _alive]) ~ _density",
                data=sub_df,
                family=sm.families.Binomial(),
            ).fit()

            model_trt = smf.glm(
                formula="np.column_stack([_eaten, _alive]) ~ C(_grp)",
                data=sub_df,
                family=sm.families.Binomial(),
            ).fit()

            dev_dens = max(0.0, model_trt.deviance - model_main.deviance)
            df_dens = model_trt.df_resid - model_main.df_resid
            p_dens = float(1.0 - stats.chi2.cdf(dev_dens, max(1, df_dens)))

            dev_trt = max(0.0, model_dens.deviance - model_main.deviance)
            df_trt = model_dens.df_resid - model_main.df_resid
            p_trt = float(1.0 - stats.chi2.cdf(dev_trt, max(1, df_trt)))

            dev_int = max(0.0, model_main.deviance - model_full.deviance)
            df_int = model_main.df_resid - model_full.df_resid
            p_int = float(1.0 - stats.chi2.cdf(dev_int, max(1, df_int)))

            anova_table = [
                {
                    "factor": f"Prey Density ({density_col})",
                    "deviance": float(dev_dens),
                    "df": int(df_dens),
                    "p_value": float(p_dens),
                    "significant": bool(p_dens < 0.05),
                },
                {
                    "factor": f"Treatment Factor ({class_col})",
                    "deviance": float(dev_trt),
                    "df": int(df_trt),
                    "p_value": float(p_trt),
                    "significant": bool(p_trt < 0.05),
                },
                {
                    "factor": f"Interaction ({density_col} × {class_col})",
                    "deviance": float(dev_int),
                    "df": int(df_int),
                    "p_value": float(p_int),
                    "significant": bool(p_int < 0.05),
                },
                {
                    "factor": "Residual Deviance",
                    "deviance": float(model_full.deviance),
                    "df": int(model_full.df_resid),
                    "p_value": np.nan,
                    "significant": False,
                },
            ]
        else:
            if sub_df[density_col].nunique() < 2:
                return {
                    "supported": False,
                    "reason": "Single-factor GLM requires at least 2 distinct prey density levels.",
                }
            classes = ["Overall"]
            X = np.column_stack([np.ones(len(sub_df), dtype=float), sub_df[density_col].values])
            model_full = sm.GLM(y_mat, X, family=sm.families.Binomial()).fit()
            model_null = sm.GLM(y_mat, np.ones((len(sub_df), 1)), family=sm.families.Binomial()).fit()

            dev_dens = max(0.0, model_null.deviance - model_full.deviance)
            p_dens = float(1.0 - stats.chi2.cdf(dev_dens, 1))

            anova_table = [
                {
                    "factor": f"Prey Density ({density_col})",
                    "deviance": float(dev_dens),
                    "df": 1,
                    "p_value": float(p_dens),
                    "significant": bool(p_dens < 0.05),
                },
                {
                    "factor": "Residual Deviance",
                    "deviance": float(model_full.deviance),
                    "df": int(model_full.df_resid),
                    "p_value": np.nan,
                    "significant": False,
                },
            ]

        coef_table = []
        for term, coef, se, z, p in zip(
            model_full.params.index,
            model_full.params,
            model_full.bse,
            model_full.tvalues,
            model_full.pvalues,
        ):
            clean_term = (
                str(term)
                .replace("np.column_stack", "")
                .replace("_density", f"{density_col}")
                .replace("C(_grp)", f"{class_col}")
            )
            with np.errstate(over="ignore", invalid="ignore"):
                or_val = float(np.exp(coef))
                ci_lower = float(np.exp(coef - 1.96 * se))
                ci_upper = float(np.exp(coef + 1.96 * se))
            coef_table.append(
                {
                    "term": clean_term,
                    "estimate": float(coef),
                    "std_error": float(se),
                    "z_value": float(z),
                    "p_value": float(p),
                    "odds_ratio": or_val,
                    "or_ci_lower": ci_lower,
                    "or_ci_upper": ci_upper,
                    "significant": bool(p < 0.05),
                }
            )

        dens_grid = np.linspace(
            max(0.5, float(sub_df[density_col].min())),
            float(sub_df[density_col].max()) * 1.05,
            100,
        )
        interaction_curves = {}
        for c in classes:
            if has_class:
                temp_df = pd.DataFrame({"_density": dens_grid, "_grp": [c] * len(dens_grid)})
                pred_prob = model_full.predict(temp_df)
            else:
                X_pred = np.column_stack([np.ones_like(dens_grid), dens_grid])
                pred_prob = model_full.predict(X_pred)

            interaction_curves[str(c)] = {
                "density": dens_grid.tolist(),
                "prob_eaten": pred_prob.tolist(),
            }

        mcfadden_r2 = (
            float(1.0 - (model_full.deviance / model_null.deviance))
            if model_null.deviance > 0
            else 0.0
        )

        int_sig = anova_table[2]["significant"] if (has_class and len(anova_table) > 2) else False
        interpretation = (
            (
                f"Factorial GLM fitted with McFadden's Pseudo R² = {mcfadden_r2:.4f}. "
                + (
                    f"Significant density × {class_col} interaction detected (P = {anova_table[2]['p_value']:.4e}), "
                    f"indicating that prey consumption efficiency shifts across density levels depending on {class_col}."
                    if int_sig
                    else f"No significant density × {class_col} interaction detected (P = {anova_table[2]['p_value']:.4f}). Slopes across groups remain parallel."
                )
            )
            if has_class
            else f"Single-factor GLM fitted with McFadden's Pseudo R² = {mcfadden_r2:.4f}."
        )

        return {
            "supported": True,
            "has_class": has_class,
            "mcfadden_r2": mcfadden_r2,
            "aic": float(model_full.aic),
            "bic": float(model_full.bic if hasattr(model_full, "bic") else np.nan),
            "residual_deviance": float(model_full.deviance),
            "null_deviance": float(model_null.deviance),
            "anova_table": anova_table,
            "coefficients": coef_table,
            "interpretation": interpretation,
            "plot_data": {"interaction_curves": interaction_curves},
        }
    except Exception as e:
        return {"supported": False, "reason": f"Factorial GLM execution error: {str(e)}"}
