"""
PyFrair Web Application Launcher
================================
Starts the FastAPI backend and serves the interactive React frontend.
Accessible in browser at: http://127.0.0.1:8000
"""

import os
import sys
import webbrowser
import uvicorn

if __name__ == "__main__":
    port = 8000
    host = "127.0.0.1"
    url = f"http://{host}:{port}"
    print("=" * 70)
    print(" STARTING PYFRAIR FUNCTIONAL RESPONSE WEB APPLICATION")
    print("=" * 70)
    print(f"Backend API & Web UI: {url}")
    print("Opening browser automatically...")
    print("Press Ctrl+C to stop the server.\n")

    # Try to open browser
    try:
        webbrowser.open(url)
    except Exception:
        pass

    uvicorn.run("backend.main:app", host=host, port=port, reload=True)
