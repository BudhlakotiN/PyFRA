"""
Sample dataset and file upload endpoints.
"""

import pandas as pd
from fastapi import APIRouter, File, HTTPException, UploadFile

from backend.core.config import LEGACY_SAMPLE_DATA_PATH, SAMPLE_DATA_PATH
from backend.utils.data_parser import detect_columns, parse_file_to_df
from backend.utils.json_utils import sanitize_for_json

router = APIRouter(prefix="/api", tags=["data"])


@router.get("/sample-data")
def get_sample_data():
    sample_path = SAMPLE_DATA_PATH if SAMPLE_DATA_PATH.exists() else LEGACY_SAMPLE_DATA_PATH
    if not sample_path.exists():
        raise HTTPException(status_code=404, detail="Sample dataset CombinedData.csv not found.")

    df = pd.read_csv(sample_path)
    detection = detect_columns(df)

    return sanitize_for_json(
        {
            "filename": "CombinedData.csv",
            "total_rows": len(df),
            "columns": list(df.columns),
            "detection": detection,
            "preview": df.head(50).to_dict(orient="records"),
            "raw_data": df.to_dict(orient="records"),
        }
    )


@router.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        df = parse_file_to_df(content, file.filename or "")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error parsing file: {str(e)}")

    detection = detect_columns(df)

    for c in [detection["density_col"], detection["eaten_col"], detection["alive_col"]]:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce")

    df = df.dropna(subset=[c for c in [detection["density_col"], detection["eaten_col"]] if c in df.columns])

    return sanitize_for_json(
        {
            "filename": file.filename,
            "total_rows": len(df),
            "columns": list(df.columns),
            "detection": detection,
            "preview": df.head(50).to_dict(orient="records"),
            "raw_data": df.to_dict(orient="records"),
        }
    )
