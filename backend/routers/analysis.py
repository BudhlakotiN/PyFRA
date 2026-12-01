"""
Functional response and advanced statistical analysis API routes.
"""

import pandas as pd
from fastapi import APIRouter

from backend.analysis.advanced import (
    run_advanced_diagnostics,
    run_basic_descriptive_stats,
    run_chi_square_goodness_of_fit,
    run_factorial_glm,
    run_frr_analysis,
    run_global_f_test,
    run_thermal_tpc,
)
from backend.schemas.analysis import AnalysisRequest, GoodnessOfFitRequest, TPCRequest
from backend.services.analysis_service import run_full_analysis_pipeline
from backend.utils.data_parser import resolve_class_and_alive
from backend.utils.json_utils import sanitize_for_json

router = APIRouter(prefix="/api", tags=["analysis"])


@router.post("/analyze")
def run_analysis(req: AnalysisRequest):
    return run_full_analysis_pipeline(req)


@router.post("/analysis/descriptive")
def api_descriptive(req: AnalysisRequest):
    df = pd.DataFrame(req.data)
    has_class = bool(req.class_col and req.class_col in df.columns and req.class_col != "__all__")
    return sanitize_for_json(
        run_basic_descriptive_stats(
            df, req.density_col, req.eaten_col, req.class_col if has_class else None
        )
    )


@router.post("/analysis/diagnostics")
def api_diagnostics(req: AnalysisRequest):
    df, alive_col, class_col, _ = resolve_class_and_alive(
        pd.DataFrame(req.data), req.density_col, req.eaten_col, req.alive_col, req.class_col
    )
    return sanitize_for_json(
        run_advanced_diagnostics(df, req.density_col, req.eaten_col, alive_col, class_col)
    )


@router.post("/analysis/global-f-test")
def api_global_f_test(req: AnalysisRequest):
    df = pd.DataFrame(req.data)
    has_class = bool(req.class_col and req.class_col in df.columns and req.class_col != "__all__")
    if not has_class:
        return {"supported": False, "reason": "Requires a grouping factor column (Temp or species)."}
    return sanitize_for_json(
        run_global_f_test(df, req.density_col, req.eaten_col, req.class_col, time_T=req.time_T)
    )


@router.post("/analysis/factorial-glm")
def api_factorial_glm(req: AnalysisRequest):
    df, alive_col, class_col, _ = resolve_class_and_alive(
        pd.DataFrame(req.data), req.density_col, req.eaten_col, req.alive_col, req.class_col
    )
    return sanitize_for_json(
        run_factorial_glm(df, req.density_col, req.eaten_col, alive_col, class_col)
    )


@router.post("/analysis/thermal-tpc")
def api_thermal_tpc(req: TPCRequest):
    return sanitize_for_json(run_thermal_tpc(req.table2_params))


@router.post("/analysis/frr")
def api_frr(req: TPCRequest):
    return sanitize_for_json(run_frr_analysis(req.table2_params))


@router.post("/analysis/goodness-of-fit")
def api_goodness_of_fit(req: GoodnessOfFitRequest):
    df = pd.DataFrame(req.data)
    has_class = bool(req.class_col and req.class_col in df.columns and req.class_col != "__all__")
    return sanitize_for_json(
        run_chi_square_goodness_of_fit(
            df,
            density_col=req.density_col,
            eaten_col=req.eaten_col,
            class_col=req.class_col if has_class else "",
            table2_params=req.table2_params,
            time_T=req.time_T,
        )
    )
