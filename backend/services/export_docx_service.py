"""
Word (.docx) report generation service for analysis results.
"""

import io
from typing import List
import docx
import numpy as np
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH

from backend.schemas.export import DocxExportRequest
from backend.utils.formatting import format_number


def _create_table_with_headers(doc: docx.Document, headers: List[str]):
    tbl = doc.add_table(rows=1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr_cells = tbl.rows[0].cells
    for idx, text in enumerate(headers):
        hdr_cells[idx].text = text
    return tbl


def _append_row(tbl, values: List[str]) -> None:
    cells = tbl.add_row().cells
    for idx, val in enumerate(values):
        cells[idx].text = val


def _add_table1_section(doc: docx.Document, table1: List[dict]) -> None:
    doc.add_heading("Table 1: Logistic Regression and Response Type Determination", level=1)
    doc.add_paragraph(
        "First-order logistic regression analysis of the proportion of prey consumed as a function of initial prey density to distinguish Type II from Type III response curves."
    )
    tbl = _create_table_with_headers(
        doc,
        ["Stage/Group", "Type of Response", "Coefficient", "Estimate", "Std. Error", "P-value", "McFadden R²"],
    )
    for r in table1:
        _append_row(
            tbl,
            [
                str(r.get("class", "")),
                str(r.get("response_type", "")),
                "Constant",
                format_number(r.get("constant_estimate"), ".4f"),
                format_number(r.get("constant_se"), ".4f"),
                format_number(r.get("constant_p"), ".2e"),
                format_number(r.get("mcfadden_r2"), ".4f"),
            ],
        )
        _append_row(
            tbl,
            [
                str(r.get("class", "")),
                str(r.get("response_type", "")),
                "Linear",
                format_number(r.get("linear_estimate"), ".4f"),
                format_number(r.get("linear_se"), ".4f"),
                format_number(r.get("linear_p"), ".4f"),
                format_number(r.get("mcfadden_r2"), ".4f"),
            ],
        )
    doc.add_paragraph("* Significant at P < 0.05 | ** Significant at P < 0.01 | *** Significant at P < 0.001\n")


def _add_table2_section(doc: docx.Document, table2: List[dict]) -> None:
    doc.add_heading("Table 2: Rogers' Type II Parameter Estimates and 95% Confidence Intervals", level=1)
    doc.add_paragraph(
        "Non-linear maximum likelihood parameter estimates (attack rate a, handling time Th, and maximum feeding capacity T/Th) with empirical 95% percentile bootstrap confidence intervals."
    )
    tbl = _create_table_with_headers(
        doc,
        ["Stage/Group", "Parameter", "Estimate", "Std. Error", "Lower 95% CI", "Upper 95% CI", "T / Th (Max/day)"],
    )
    for r in table2:
        cls_name = str(r.get("class", ""))
        max_feed = format_number(r.get("max_feeding_rate"), ".2f")
        _append_row(
            tbl,
            [
                cls_name,
                "a (Attack rate)",
                format_number(r.get("a_estimate"), ".4f"),
                format_number(r.get("a_se"), ".4f"),
                format_number(r.get("a_ci_lower"), ".4f"),
                format_number(r.get("a_ci_upper"), ".4f"),
                max_feed,
            ],
        )
        _append_row(
            tbl,
            [
                cls_name,
                "Th (Handling time)",
                format_number(r.get("h_estimate"), ".4f"),
                format_number(r.get("h_se"), ".4f"),
                format_number(r.get("h_ci_lower"), ".4f"),
                format_number(r.get("h_ci_upper"), ".4f"),
                max_feed,
            ],
        )
    doc.add_paragraph("\n")


def _add_table3_section(doc: docx.Document, table3: List[dict]) -> None:
    doc.add_heading("Table 3: Pairwise Differences between Functional Response Parameters", level=1)
    doc.add_paragraph(
        "Pairwise differences between functional response parameters across treatments/stages with approximate standard errors and z-tests (frair_compare equivalent)."
    )
    tbl = _create_table_with_headers(
        doc, ["Comparison", "Parameter", "Estimate", "Approximate SE", "z value", "P-value"]
    )
    for r in table3:
        comp_name = str(r.get("comparison", ""))
        _append_row(
            tbl,
            [
                comp_name,
                "Da (Diff in a)",
                format_number(r.get("Da_estimate"), ".5f"),
                format_number(r.get("Da_se"), ".5f"),
                format_number(r.get("Da_z"), ".4f"),
                format_number(r.get("Da_p"), ".4f"),
            ],
        )
        _append_row(
            tbl,
            [
                comp_name,
                "DTh (Diff in Th)",
                format_number(r.get("Dh_estimate"), ".5f"),
                format_number(r.get("Dh_se"), ".5f"),
                format_number(r.get("Dh_z"), ".4f"),
                format_number(r.get("Dh_p"), ".4f"),
            ],
        )
    doc.add_paragraph("\n")


def _add_table4_section(doc: docx.Document, table4: List[dict]) -> None:
    doc.add_heading("Table 4: Model Selection and Information Criteria", level=1)
    doc.add_paragraph(
        "Comparative model fit statistics across Type I, Holling II, Rogers II, Hassell III, and Hassell III-NR."
    )
    tbl = _create_table_with_headers(
        doc, ["Stage/Group", "Rank", "Model", "K", "-2 Log L", "AIC", "Δ AIC"]
    )
    for r in table4:
        _append_row(
            tbl,
            [
                str(r.get("class", "")),
                str(r.get("rank", "")),
                str(r.get("model", "")),
                str(r.get("k_params", "")),
                format_number(r.get("minus2logL"), ".3f"),
                format_number(r.get("aic"), ".3f"),
                format_number(r.get("delta_aic"), ".3f"),
            ],
        )
    doc.add_paragraph("\n")


def _add_advanced_sections(doc: docx.Document, req: DocxExportRequest) -> None:
    if req.global_f_test and req.global_f_test.get("supported"):
        f_info = req.global_f_test
        doc.add_heading("Table 5: Global Extra Sum-of-Squares F-Test & LRT (Xue et al., 2025)", level=1)
        doc.add_paragraph(f"{f_info.get('interpretation', '')}")
        f_tbl = _create_table_with_headers(
            doc, ["Model Specification", "Residual SS", "df", "F-statistic", "P-value (F)", "LRT χ² (P)"]
        )
        _append_row(
            f_tbl,
            [
                "Pooled (Single curve)",
                f"{f_info['pooled_params']['ss_resid']:.3f}",
                str(f_info["pooled_params"]["df"]),
                "-",
                "-",
                "-",
            ],
        )
        _append_row(
            f_tbl,
            [
                f"Unpooled ({f_info.get('k_groups', 0)} curves)",
                f"{f_info['unpooled_total']['ss_resid']:.3f}",
                str(f_info["unpooled_total"]["df"]),
                f"{f_info['f_test']['f_statistic']:.3f}",
                f"{f_info['f_test']['p_value']:.4e}",
                f"{f_info['lrt']['chi2_stat']:.3f} ({f_info['lrt']['p_value']:.4e})",
            ],
        )
        doc.add_paragraph("\n")

    if req.factorial_glm and req.factorial_glm.get("supported"):
        glm_info = req.factorial_glm
        doc.add_heading("Table 6: Factorial Interaction GLM Analysis (Feng et al., 2018)", level=1)
        doc.add_paragraph(f"{glm_info.get('interpretation', '')}")
        g_tbl = _create_table_with_headers(doc, ["Source of Variation", "Deviance", "df", "P-value (> χ²)"])
        for row in glm_info.get("anova_table", []):
            p_val = row.get("p_value")
            _append_row(
                g_tbl,
                [
                    str(row.get("factor", "")),
                    f"{row.get('deviance', 0.0):.3f}",
                    str(row.get("df", "")),
                    f"{p_val:.4e}" if (p_val is not None and not np.isnan(p_val)) else "-",
                ],
            )
        doc.add_paragraph("\n")

    if req.thermal_tpc and req.thermal_tpc.get("supported"):
        tpc = req.thermal_tpc
        doc.add_heading("Table 7: Thermal Performance Curve (TPC) & Topt Parameters (Wang et al., 2019)", level=1)
        doc.add_paragraph(f"{tpc.get('interpretation', '')}")
        tpc_tbl = _create_table_with_headers(
            doc, ["Temp (°C)", "Attack Rate a", "Fitted a(T)", "Max Feeding (1/Th)", "Fitted Feed(T)", "Notes"]
        )
        for pt in tpc.get("data_points", []):
            _append_row(
                tpc_tbl,
                [
                    f"{pt.get('temp', 0):.1f}",
                    f"{pt.get('a', 0.0):.4f}",
                    f"{pt.get('fitted_a', 0.0):.4f}",
                    f"{pt.get('feed_rate', 0.0):.2f}",
                    f"{pt.get('fitted_feed', 0.0):.2f}",
                    "Empirical",
                ],
            )
        doc.add_paragraph(
            f"Optimum: T_opt(a) = {tpc.get('t_opt_a', 0):.1f}°C | T_opt(feed) = {tpc.get('t_opt_feed', 0):.1f}°C\n"
        )

    if req.frr_analysis and req.frr_analysis.get("supported"):
        frr = req.frr_analysis
        doc.add_heading("Table 8: Functional Response Ratio (FRR = a/Th) Predation Efficiency (Xue et al., 2025)", level=1)
        doc.add_paragraph(f"{frr.get('interpretation', '')}")
        frr_tbl = _create_table_with_headers(
            doc, ["Rank", "Group", "Attack Rate (a)", "Handling (Th)", "FRR (a/Th)", "95% CI", "Rel. Efficiency"]
        )
        for item in frr.get("ranking_table", []):
            _append_row(
                frr_tbl,
                [
                    str(item.get("rank", "")),
                    str(item.get("class", "")),
                    f"{item.get('a', 0.0):.4f}",
                    f"{item.get('h', 0.0):.4f}",
                    f"{item.get('frr', 0.0):.2f}",
                    f"[{item.get('ci_lower', 0.0):.2f}, {item.get('ci_upper', 0.0):.2f}]",
                    f"{item.get('relative_efficiency_pct', 0.0):.1f}%",
                ],
            )
        doc.add_paragraph("\n")

    if req.goodness_of_fit and req.goodness_of_fit.get("supported"):
        gof = req.goodness_of_fit
        doc.add_heading("Table 9: Observed vs Theoretical Chi-Square (χ²) Goodness-of-Fit (Wang et al., 2019)", level=1)
        doc.add_paragraph(f"{gof.get('interpretation', '')}")
        gof_tbl = _create_table_with_headers(
            doc, ["Treatment", "χ² Statistic", "df", "P-value", "R²", "Fit Quality"]
        )
        for c, res in gof.get("results_by_class", {}).items():
            _append_row(
                gof_tbl,
                [
                    str(c),
                    f"{res.get('chi2_stat', 0.0):.3f}",
                    str(res.get("df", "")),
                    f"{res.get('p_value', 0.0):.4f}",
                    f"{res.get('r2', 0.0):.3f}",
                    "Valid Fit (P > 0.05)" if res.get("is_valid_fit") else "Significant Dev.",
                ],
            )
        doc.add_paragraph("\n")

    if req.basic_descriptive and req.basic_descriptive.get("supported"):
        bd = req.basic_descriptive
        doc.add_heading("Table 10: Basic Descriptive Statistics & Balance Audit", level=1)
        doc.add_paragraph(
            f"{bd.get('balance_summary', '')} | Total Offered: {bd.get('total_offered', 0):.0f}, Total Eaten: {bd.get('total_eaten', 0):.0f} (Mean ratio: {bd.get('global_consumption_ratio', 0.0):.3f})"
        )
        d_tbl = _create_table_with_headers(
            doc, ["Group", "Density (N0)", "n", "Mean Eaten (Ne)", "Std. Error", "Median", "Prop. Eaten"]
        )
        for row in bd.get("summary_table", [])[:40]:
            _append_row(
                d_tbl,
                [
                    str(row.get("class", "")),
                    f"{row.get('density', 0):.0f}",
                    str(row.get("replicates", "")),
                    f"{row.get('mean_eaten', 0.0):.2f}",
                    f"{row.get('se_eaten', 0.0):.2f}",
                    f"{row.get('median_eaten', 0.0):.1f}",
                    f"{row.get('mean_prop_eaten', 0.0):.3f}",
                ],
            )
        doc.add_paragraph("\n")


def generate_docx_report(req: DocxExportRequest) -> io.BytesIO:
    """Build a formatted Word (.docx) report containing all requested analysis tables."""
    doc = docx.Document()

    t_para = doc.add_heading(req.title, level=0)
    t_para.alignment = WD_ALIGN_PARAGRAPH.CENTER

    sub = doc.add_paragraph()
    sub.add_run("Automated Functional Response Analysis Pipeline (Python/PyFrair Web)\n").bold = True
    sub.add_run("Generated by Functional Response Web Application\n")

    if req.table1:
        _add_table1_section(doc, req.table1)
    if req.table2:
        _add_table2_section(doc, req.table2)
    if req.table3:
        _add_table3_section(doc, req.table3)
    if req.table4:
        _add_table4_section(doc, req.table4)
    _add_advanced_sections(doc, req)

    doc_io = io.BytesIO()
    doc.save(doc_io)
    doc_io.seek(0)
    return doc_io
