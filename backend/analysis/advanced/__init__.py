"""
Advanced statistical and ecological analyses for Functional Response (PyFrair).
"""

from backend.analysis.advanced.descriptive import run_basic_descriptive_stats
from backend.analysis.advanced.diagnostics import run_advanced_diagnostics
from backend.analysis.advanced.global_f_test import run_global_f_test
from backend.analysis.advanced.factorial_glm import run_factorial_glm
from backend.analysis.advanced.thermal_tpc import run_thermal_tpc
from backend.analysis.advanced.frr import run_frr_analysis
from backend.analysis.advanced.goodness_of_fit import run_chi_square_goodness_of_fit

__all__ = [
    "run_basic_descriptive_stats",
    "run_advanced_diagnostics",
    "run_global_f_test",
    "run_factorial_glm",
    "run_thermal_tpc",
    "run_frr_analysis",
    "run_chi_square_goodness_of_fit",
]
