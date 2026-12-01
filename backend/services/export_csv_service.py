"""
Zipped CSV export service for analysis tables.
"""

import io
import zipfile
import pandas as pd

from backend.schemas.export import DocxExportRequest


def generate_csv_zip(req: DocxExportRequest) -> io.BytesIO:
    """Package all available analysis tables as CSV files inside an in-memory ZIP archive."""
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        if req.table1:
            zf.writestr("Table1_Logistic_Regression.csv", pd.DataFrame(req.table1).to_csv(index=False))
        if req.table2:
            zf.writestr("Table2_Parameter_Estimates.csv", pd.DataFrame(req.table2).to_csv(index=False))
        if req.table3:
            zf.writestr("Table3_Pairwise_Comparisons.csv", pd.DataFrame(req.table3).to_csv(index=False))
        if req.table4:
            zf.writestr("Table4_Model_Selection.csv", pd.DataFrame(req.table4).to_csv(index=False))

        if req.global_f_test and req.global_f_test.get("supported"):
            f_rows = req.global_f_test.get("group_stats", [])
            if f_rows:
                zf.writestr("Table5_Global_F_Test_Groups.csv", pd.DataFrame(f_rows).to_csv(index=False))

        if req.factorial_glm and req.factorial_glm.get("supported"):
            anova_rows = req.factorial_glm.get("anova_table", [])
            coef_rows = req.factorial_glm.get("coefficients", [])
            if anova_rows:
                zf.writestr("Table6_Factorial_GLM_ANOVA.csv", pd.DataFrame(anova_rows).to_csv(index=False))
            if coef_rows:
                zf.writestr(
                    "Table6_Factorial_GLM_Coefficients.csv", pd.DataFrame(coef_rows).to_csv(index=False)
                )

        if req.thermal_tpc and req.thermal_tpc.get("supported"):
            tpc_rows = req.thermal_tpc.get("data_points", [])
            if tpc_rows:
                zf.writestr("Table7_Thermal_TPC.csv", pd.DataFrame(tpc_rows).to_csv(index=False))

        if req.frr_analysis and req.frr_analysis.get("supported"):
            frr_rows = req.frr_analysis.get("ranking_table", [])
            if frr_rows:
                zf.writestr("Table8_FRR_Rankings.csv", pd.DataFrame(frr_rows).to_csv(index=False))

        if req.goodness_of_fit and req.goodness_of_fit.get("supported"):
            gof_summary = [
                {
                    "class": c,
                    "chi2_stat": res.get("chi2_stat"),
                    "df": res.get("df"),
                    "p_value": res.get("p_value"),
                    "r2": res.get("r2"),
                    "rmse": res.get("rmse"),
                    "mae": res.get("mae"),
                }
                for c, res in req.goodness_of_fit.get("results_by_class", {}).items()
            ]
            if gof_summary:
                zf.writestr("Table9_Goodness_of_Fit.csv", pd.DataFrame(gof_summary).to_csv(index=False))

        if req.basic_descriptive and req.basic_descriptive.get("supported"):
            desc_rows = req.basic_descriptive.get("summary_table", [])
            if desc_rows:
                zf.writestr("Table10_Descriptive_Statistics.csv", pd.DataFrame(desc_rows).to_csv(index=False))

        if req.advanced_diagnostics and req.advanced_diagnostics.get("supported"):
            disp_rows = req.advanced_diagnostics.get("overdispersion_table", [])
            marg_rows = req.advanced_diagnostics.get("marginal_consumption_table", [])
            if disp_rows:
                zf.writestr(
                    "Table11_Overdispersion_Diagnostics.csv", pd.DataFrame(disp_rows).to_csv(index=False)
                )
            if marg_rows:
                zf.writestr("Table12_Marginal_Consumption.csv", pd.DataFrame(marg_rows).to_csv(index=False))

    zip_buffer.seek(0)
    return zip_buffer
