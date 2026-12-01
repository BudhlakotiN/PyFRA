"""
Export endpoints for Word (.docx) reports and zipped CSV tables.
"""

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from backend.schemas.export import DocxExportRequest
from backend.services.export_csv_service import generate_csv_zip
from backend.services.export_docx_service import generate_docx_report

router = APIRouter(prefix="/api/export", tags=["export"])


@router.post("/docx")
def export_docx(req: DocxExportRequest):
    doc_io = generate_docx_report(req)
    return StreamingResponse(
        doc_io,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": "attachment; filename=ResultsFinal_Python.docx"},
    )


@router.post("/csv")
def export_csv(req: DocxExportRequest):
    zip_buffer = generate_csv_zip(req)
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=FunctionalResponse_Tables.zip"},
    )
