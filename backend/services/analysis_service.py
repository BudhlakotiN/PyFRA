"""
Orchestration service for the end-to-end Functional Response Analysis pipeline.
"""

from typing import Any, Dict, List, Tuple
import numpy as np
import pandas as pd
from fastapi import HTTPException

from backend.analysis.advanced import (
    run_advanced_diagnostics,
    run_basic_descriptive_stats,
    run_chi_square_goodness_of_fit,
    run_factorial_glm,
    run_frr_analysis,
    run_global_f_test,
    run_thermal_tpc,
)
from backend.analysis.core import (
    frair_boot,
    frair_compare,
    frair_fit,
    frair_test,
    model_selection_table,
    rogersII_fun,
)
from backend.schemas.analysis import AnalysisRequest
from backend.utils.data_parser import sort_class_values
from backend.utils.json_utils import sanitize_for_json

MODEL_DISPLAY_ORDER = ["rogersII", "hollingsII", "typeI", "hassIII", "hassIIInr"]


def _prepare_dataframe(req: AnalysisRequest) -> Tuple[pd.DataFrame, str, str, bool, List[Any]]:
    if not req.data:
        raise HTTPException(status_code=400, detail="No data provided for analysis.")

    df = pd.DataFrame(req.data)
    if req.density_col not in df.columns or req.eaten_col not in df.columns:
        raise HTTPException(
            status_code=400,
            detail=f"Required columns '{req.density_col}' and '{req.eaten_col}' must be in data.",
        )

    df[req.density_col] = pd.to_numeric(df[req.density_col], errors="coerce")
    df[req.eaten_col] = pd.to_numeric(df[req.eaten_col], errors="coerce")

    if req.alive_col and req.alive_col in df.columns:
        alive_col = req.alive_col
        df[alive_col] = pd.to_numeric(df[alive_col], errors="coerce")
    else:
        alive_col = "_alive_computed"
        df[alive_col] = df[req.density_col] - df[req.eaten_col]

    df = df.dropna(subset=[req.density_col, req.eaten_col, alive_col])
    if df.empty:
        raise HTTPException(
            status_code=400,
            detail="No valid numeric observations remain after filtering missing values.",
        )

    has_class = bool(req.class_col and req.class_col in df.columns and req.class_col != "__all__")
    if has_class:
        class_col = req.class_col
        unique_classes = sort_class_values(df[class_col].unique())
    else:
        class_col = "_class_col_temp"
        df[class_col] = "Overall"
        unique_classes = ["Overall"]

    return df, alive_col, class_col, has_class, unique_classes


def _compute_table1_logistic(
    df: pd.DataFrame,
    unique_classes: List[Any],
    density_col: str,
    eaten_col: str,
    alive_col: str,
    class_col: str,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    table1 = []
    logistic_trend_lines = {}

    for cls in unique_classes:
        sub_df = df[df[class_col] == cls].copy()
        test_res = frair_test(
            sub_df, density_col=density_col, eaten_col=eaten_col, alive_col=alive_col
        )
        t2 = test_res.modT2
        t3 = test_res.modT3
        has_lin = len(t2.params) > 1
        has_poly = t3 is not None and len(t3.params) > 2

        mcfadden_r2 = float(1.0 - (t2.deviance / t2.null_deviance)) if t2.null_deviance > 0 else 0.0
        poly_mcfadden_r2 = (
            float(1.0 - (t3.deviance / t3.null_deviance))
            if has_poly and t3.null_deviance > 0
            else np.nan
        )

        table1.append(
            {
                "class": str(cls),
                "response_type": test_res.response_type,
                "description": test_res.description,
                "mcfadden_r2": mcfadden_r2,
                "constant_estimate": float(t2.params[0]),
                "constant_se": float(t2.bse[0]),
                "constant_z": float(t2.tvalues[0]),
                "constant_p": float(t2.pvalues[0]),
                "linear_estimate": float(t2.params[1]) if has_lin else np.nan,
                "linear_se": float(t2.bse[1]) if has_lin else np.nan,
                "linear_z": float(t2.tvalues[1]) if has_lin else np.nan,
                "linear_p": float(t2.pvalues[1]) if has_lin else np.nan,
                "poly_mcfadden_r2": poly_mcfadden_r2,
                "poly_constant_estimate": float(t3.params[0]) if has_poly else np.nan,
                "poly_constant_se": float(t3.bse[0]) if has_poly else np.nan,
                "poly_constant_z": float(t3.tvalues[0]) if has_poly else np.nan,
                "poly_constant_p": float(t3.pvalues[0]) if has_poly else np.nan,
                "poly_linear_estimate": float(t3.params[1]) if has_poly else np.nan,
                "poly_linear_se": float(t3.bse[1]) if has_poly else np.nan,
                "poly_linear_z": float(t3.tvalues[1]) if has_poly else np.nan,
                "poly_linear_p": float(t3.pvalues[1]) if has_poly else np.nan,
                "poly_quad_estimate": float(t3.params[2]) if has_poly else np.nan,
                "poly_quad_se": float(t3.bse[2]) if has_poly else np.nan,
                "poly_quad_z": float(t3.tvalues[2]) if has_poly else np.nan,
                "poly_quad_p": float(t3.pvalues[2]) if has_poly else np.nan,
            }
        )

        x_min = float(sub_df[density_col].min())
        x_max = float(sub_df[density_col].max())
        dens_grid = np.linspace(max(0.1, x_min), x_max * 1.05, 120)
        exog_grid = (
            np.column_stack([np.ones_like(dens_grid), dens_grid])
            if has_lin
            else np.ones((len(dens_grid), 1), dtype=float)
        )
        pred_props = t2.predict(exog_grid)
        pred_props_poly = (
            t3.predict(np.column_stack([np.ones_like(dens_grid), dens_grid, dens_grid**2])).tolist()
            if has_poly
            else None
        )
        logistic_trend_lines[str(cls)] = {
            "x": dens_grid.tolist(),
            "y_prop": pred_props.tolist(),
            "y_prop_poly": pred_props_poly,
        }

    return table1, logistic_trend_lines


def _compute_table2_rogers(
    df: pd.DataFrame,
    unique_classes: List[Any],
    density_col: str,
    eaten_col: str,
    class_col: str,
    time_T: float,
    n_boot: int,
    seed: int,
    grid_x: np.ndarray,
):
    table2 = []
    fits_map = {}
    boots_map = {}
    curve_data = {}
    bootstrap_bands = {}

    for cls in unique_classes:
        cls_str = str(cls)
        sub_df = df[df[class_col] == cls].copy()

        fit_rogers = frair_fit(
            sub_df,
            response="rogersII",
            density_col=density_col,
            eaten_col=eaten_col,
            start={"a": 0.5, "h": 0.08},
            fixed={"T": time_T},
        )
        fits_map[cls_str] = fit_rogers

        boot_res = frair_boot(fit_rogers, nboot=n_boot, seed=seed)
        boots_map[cls_str] = boot_res
        boot_cis = boot_res.confint(0.95)

        a_est = float(fit_rogers.params["a"])
        a_se = float(fit_rogers.se["a"])
        a_p = float(fit_rogers.p_values["a"])

        h_est = float(fit_rogers.params["h"])
        h_se = float(fit_rogers.se["h"])
        h_p = float(fit_rogers.p_values["h"])

        max_feed = float(time_T / h_est) if h_est > 0 else np.nan
        clearance_rate = float(a_est / h_est) if h_est > 0 else np.nan

        table2.append(
            {
                "class": cls_str,
                "nobs": fit_rogers.nobs,
                "minus2logL": float(fit_rogers.minus2ll),
                "aic": float(fit_rogers.aic),
                "a_estimate": a_est,
                "a_se": a_se,
                "a_p": a_p,
                "a_ci_lower": float(boot_cis["a"][0]),
                "a_ci_upper": float(boot_cis["a"][1]),
                "h_estimate": h_est,
                "h_se": h_se,
                "h_p": h_p,
                "h_ci_lower": float(boot_cis["h"][0]),
                "h_ci_upper": float(boot_cis["h"][1]),
                "max_feeding_rate": max_feed,
                "clearance_rate": clearance_rate,
            }
        )

        y_fit = rogersII_fun(grid_x, a_est, h_est, T=time_T)
        curve_data[cls_str] = {"x": grid_x.tolist(), "y": y_fit.tolist()}

        boot_curve_matrix = [
            rogersII_fun(grid_x, b_row[0], b_row[1], T=time_T)
            for b_row in boot_res.boot_matrix
            if not np.any(np.isnan(b_row)) and b_row[0] > 0 and b_row[1] > 0
        ]
        if boot_curve_matrix:
            b_arr = np.array(boot_curve_matrix)
            bootstrap_bands[cls_str] = {
                "x": grid_x.tolist(),
                "median": np.median(b_arr, axis=0).tolist(),
                "lower": np.percentile(b_arr, 2.5, axis=0).tolist(),
                "upper": np.percentile(b_arr, 97.5, axis=0).tolist(),
            }

    return table2, fits_map, boots_map, curve_data, bootstrap_bands


def _compute_table3_pairwise(
    unique_classes: List[Any], fits_map: Dict[str, Any]
) -> List[Dict[str, Any]]:
    table3 = []
    if len(unique_classes) <= 1:
        return table3

    for i in range(len(unique_classes)):
        for j in range(i + 1, len(unique_classes)):
            c1, c2 = str(unique_classes[i]), str(unique_classes[j])
            comp = frair_compare(fits_map[c1], fits_map[c2], label1=c1, label2=c2)
            table3.append(
                {
                    "comparison": f"({c1}-{c2})",
                    "class1": c1,
                    "class2": c2,
                    "Da_estimate": float(comp.delta_params["Da"]),
                    "Da_se": float(comp.se_deltas["Da"]),
                    "Da_z": float(comp.z_deltas["Da"]),
                    "Da_p": float(comp.p_deltas["Da"]),
                    "Dh_estimate": float(comp.delta_params["Dh"]),
                    "Dh_se": float(comp.se_deltas["Dh"]),
                    "Dh_z": float(comp.z_deltas["Dh"]),
                    "Dh_p": float(comp.p_deltas["Dh"]),
                }
            )
    return table3


def _compute_table4_models(
    df: pd.DataFrame,
    unique_classes: List[Any],
    density_col: str,
    eaten_col: str,
    class_col: str,
    time_T: float,
    grid_x: np.ndarray,
    fits_map: Dict[str, Any],
) -> Tuple[List[Dict[str, Any]], Dict[str, Any], Dict[str, Dict[str, Any]]]:
    table4 = []
    multi_model_curves = {}
    fits_by_class_model: Dict[str, Dict[str, Any]] = {}

    for cls in unique_classes:
        cls_str = str(cls)
        sub_df = df[df[class_col] == cls].copy()
        ms_df = model_selection_table(
            sub_df, density_col=density_col, eaten_col=eaten_col, T=time_T
        )

        multi_model_curves[cls_str] = {}
        fits_by_class_model[cls_str] = {"rogersII": fits_map[cls_str]}

        for _, row in ms_df.iterrows():
            m_name = row["Model"]
            fit_obj = row["Fit_Obj"]
            if m_name != "rogersII":
                fits_by_class_model[cls_str][m_name] = fit_obj

            table4.append(
                {
                    "class": cls_str,
                    "rank": int(row["Rank"]),
                    "model": m_name,
                    "k_params": int(row["K_params"]),
                    "minus2logL": float(row["Minus2LogL"]),
                    "aic": float(row["AIC"]),
                    "delta_aic": float(row["Delta_AIC"]),
                    "akaike_weight": float(row["Akaike_Weight"]),
                }
            )

            y_m = fit_obj.predict(grid_x)
            multi_model_curves[cls_str][m_name] = {
                "x": grid_x.tolist(),
                "y": y_m.tolist(),
                "aic": float(row["AIC"]),
            }

    return table4, multi_model_curves, fits_by_class_model


def _compute_all_models_tables(
    unique_classes: List[Any],
    fits_by_class_model: Dict[str, Dict[str, Any]],
    boots_map: Dict[str, Any],
    table3: List[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    table2_all_models = []
    for cls in unique_classes:
        cls_str = str(cls)
        cls_fits = fits_by_class_model.get(cls_str, {})
        boot_cis_rogers = boots_map[cls_str].confint(0.95) if cls_str in boots_map else {}

        for m_name in MODEL_DISPLAY_ORDER:
            fit_obj = cls_fits.get(m_name)
            if fit_obj is None:
                continue

            wald_cis = fit_obj.confint_wald(0.95)
            param_rows = []
            for p_name in fit_obj.param_names:
                ci_pair = boot_cis_rogers.get(p_name) if m_name == "rogersII" else wald_cis.get(p_name)
                param_rows.append(
                    {
                        "name": p_name,
                        "estimate": float(fit_obj.params[p_name]),
                        "se": float(fit_obj.se[p_name]),
                        "z": float(fit_obj.z_values[p_name]),
                        "p": float(fit_obj.p_values[p_name]),
                        "ci_lower": float(ci_pair[0]) if ci_pair is not None else np.nan,
                        "ci_upper": float(ci_pair[1]) if ci_pair is not None else np.nan,
                        "ci_method": "Bootstrap 95% CI" if m_name == "rogersII" else "Wald 95% CI",
                    }
                )

            metrics = fit_obj.biological_metrics()
            table2_all_models.append(
                {
                    "class": cls_str,
                    "model": m_name,
                    "nobs": int(fit_obj.nobs),
                    "minus2logL": float(fit_obj.minus2ll),
                    "aic": float(fit_obj.aic),
                    "bic": float(fit_obj.bic),
                    "params": param_rows,
                    "max_feeding_rate": float(metrics["max_feeding_rate_per_day"])
                    if "max_feeding_rate_per_day" in metrics
                    else np.nan,
                    "clearance_rate": float(metrics["clearance_rate_ratio"])
                    if "clearance_rate_ratio" in metrics
                    else np.nan,
                }
            )

    table3_all_models = []
    if len(unique_classes) > 1:
        rogers_lookup = {(r["class1"], r["class2"]): r for r in table3}
        for i in range(len(unique_classes)):
            for j in range(i + 1, len(unique_classes)):
                c1, c2 = str(unique_classes[i]), str(unique_classes[j])
                for m_name in MODEL_DISPLAY_ORDER:
                    if m_name == "rogersII" and (c1, c2) in rogers_lookup:
                        r = rogers_lookup[(c1, c2)]
                        table3_all_models.append(
                            {
                                "comparison": r["comparison"],
                                "class1": c1,
                                "class2": c2,
                                "model": "rogersII",
                                "deltas": [
                                    {
                                        "param": "Da",
                                        "estimate": r["Da_estimate"],
                                        "se": r["Da_se"],
                                        "z": r["Da_z"],
                                        "p": r["Da_p"],
                                    },
                                    {
                                        "param": "Dh",
                                        "estimate": r["Dh_estimate"],
                                        "se": r["Dh_se"],
                                        "z": r["Dh_z"],
                                        "p": r["Dh_p"],
                                    },
                                ],
                            }
                        )
                        continue

                    fit1 = fits_by_class_model.get(c1, {}).get(m_name)
                    fit2 = fits_by_class_model.get(c2, {}).get(m_name)
                    if fit1 is None or fit2 is None:
                        continue
                    try:
                        comp = frair_compare(fit1, fit2, label1=c1, label2=c2)
                        deltas = [
                            {
                                "param": d_name,
                                "estimate": float(comp.delta_params[d_name]),
                                "se": float(comp.se_deltas[d_name]),
                                "z": float(comp.z_deltas[d_name]),
                                "p": float(comp.p_deltas[d_name]),
                            }
                            for d_name in comp.delta_names
                        ]
                        table3_all_models.append(
                            {
                                "comparison": f"({c1}-{c2})",
                                "class1": c1,
                                "class2": c2,
                                "model": m_name,
                                "deltas": deltas,
                            }
                        )
                    except Exception:
                        continue

    return table2_all_models, table3_all_models


def _collect_raw_points(
    df: pd.DataFrame,
    unique_classes: List[Any],
    density_col: str,
    eaten_col: str,
    alive_col: str,
    class_col: str,
) -> Dict[str, Any]:
    raw_points_by_class = {}
    for cls in unique_classes:
        sub = df[df[class_col] == cls]
        raw_points_by_class[str(cls)] = {
            "density": sub[density_col].tolist(),
            "eaten": sub[eaten_col].tolist(),
            "alive": sub[alive_col].tolist(),
            "prop_eaten": (sub[eaten_col] / sub[density_col]).tolist(),
        }
    return raw_points_by_class


def run_full_analysis_pipeline(req: AnalysisRequest) -> Dict[str, Any]:
    """Execute the full functional response and advanced statistical analysis pipeline."""
    df, alive_col, class_col, has_class, unique_classes = _prepare_dataframe(req)

    table1, logistic_trend_lines = _compute_table1_logistic(
        df, unique_classes, req.density_col, req.eaten_col, alive_col, class_col
    )

    global_max_density = float(df[req.density_col].max())
    grid_x = np.linspace(0.5, max(30.0, global_max_density * 1.05), 150)

    table2, fits_map, boots_map, curve_data, bootstrap_bands = _compute_table2_rogers(
        df,
        unique_classes,
        req.density_col,
        req.eaten_col,
        class_col,
        req.time_T,
        req.n_boot,
        req.seed,
        grid_x,
    )

    table3 = _compute_table3_pairwise(unique_classes, fits_map)

    table4, multi_model_curves, fits_by_class_model = _compute_table4_models(
        df,
        unique_classes,
        req.density_col,
        req.eaten_col,
        class_col,
        req.time_T,
        grid_x,
        fits_map,
    )

    table2_all_models, table3_all_models = _compute_all_models_tables(
        unique_classes, fits_by_class_model, boots_map, table3
    )

    raw_points_by_class = _collect_raw_points(
        df, unique_classes, req.density_col, req.eaten_col, alive_col, class_col
    )

    effective_class_col = class_col if has_class else None
    basic_desc = run_basic_descriptive_stats(
        df, density_col=req.density_col, eaten_col=req.eaten_col, class_col=effective_class_col
    )
    adv_diag = run_advanced_diagnostics(
        df,
        density_col=req.density_col,
        eaten_col=req.eaten_col,
        alive_col=alive_col,
        class_col=effective_class_col,
    )
    f_test_res = run_global_f_test(
        df,
        density_col=req.density_col,
        eaten_col=req.eaten_col,
        class_col=class_col if has_class else "",
        time_T=req.time_T,
        unpooled_fits=fits_map,
    )
    glm_res = run_factorial_glm(
        df,
        density_col=req.density_col,
        eaten_col=req.eaten_col,
        alive_col=alive_col,
        class_col=effective_class_col,
    )
    tpc_res = run_thermal_tpc(table2)
    frr_res = run_frr_analysis(table2)
    gof_res = run_chi_square_goodness_of_fit(
        df,
        density_col=req.density_col,
        eaten_col=req.eaten_col,
        class_col=class_col if has_class else "",
        table2_params=table2,
        time_T=req.time_T,
    )

    return sanitize_for_json(
        {
            "status": "success",
            "classes": [str(c) for c in unique_classes],
            "total_observations": len(df),
            "table1_logistic": table1,
            "table2_parameters": table2,
            "table2_all_models": table2_all_models,
            "table3_pairwise": table3,
            "table3_all_models": table3_all_models,
            "table4_models": table4,
            "plot_data": {
                "raw_points": raw_points_by_class,
                "rogers_curves": curve_data,
                "logistic_trends": logistic_trend_lines,
                "bootstrap_bands": bootstrap_bands,
                "multi_model_curves": multi_model_curves,
            },
            "basic_descriptive": basic_desc,
            "advanced_diagnostics": adv_diag,
            "global_f_test": f_test_res,
            "factorial_glm": glm_res,
            "thermal_tpc": tpc_res,
            "frr_analysis": frr_res,
            "goodness_of_fit": gof_res,
        }
    )
