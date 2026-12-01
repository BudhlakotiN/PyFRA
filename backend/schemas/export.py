"""
Request schemas for Word (.docx) and CSV (.zip) export endpoints.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class DocxExportRequest(BaseModel):
    """Payload containing computed tables and analysis summaries to export."""

    title: str = "Functional Response Analysis Report"
    table1: Optional[List[Dict[str, Any]]] = None
    table2: Optional[List[Dict[str, Any]]] = None
    table3: Optional[List[Dict[str, Any]]] = None
    table4: Optional[List[Dict[str, Any]]] = None
    basic_descriptive: Optional[Dict[str, Any]] = None
    advanced_diagnostics: Optional[Dict[str, Any]] = None
    global_f_test: Optional[Dict[str, Any]] = None
    factorial_glm: Optional[Dict[str, Any]] = None
    thermal_tpc: Optional[Dict[str, Any]] = None
    frr_analysis: Optional[Dict[str, Any]] = None
    goodness_of_fit: Optional[Dict[str, Any]] = None
