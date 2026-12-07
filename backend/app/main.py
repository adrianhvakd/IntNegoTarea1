from __future__ import annotations

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.demos import DemoMode, generate_demo_bytes
from app.engine import AUDIT_STORE, run_forensic_audit
from app.models import AuditResponse

app = FastAPI(
    title="DataShield AI — Forensic Data Purity & Anti-Poisoning API",
    version="1.0.0",
    description="4-layer forensic auditing engine for ML datasets (CSV, XLSX, JSON).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "online", "engine": "DataShield Forensics v1.0"}


@app.post("/api/audit", response_model=AuditResponse)
async def audit_uploaded_dataset(file: UploadFile = File(...)) -> AuditResponse:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Nombre de archivo inválido.")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="El archivo subido está vacío.")
    try:
        return run_forensic_audit(content, file.filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error analizando el dataset: {exc}") from exc


@app.get("/api/demo/{mode}", response_model=AuditResponse)
def run_demo_audit(mode: DemoMode) -> AuditResponse:
    try:
        content, filename = generate_demo_bytes(mode)
        return run_forensic_audit(content, filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/download-clean")
def download_purified_dataset() -> Response:
    stored = AUDIT_STORE.get()
    if stored is None:
        raise HTTPException(
            status_code=404,
            detail="No hay ningún dataset purificado en memoria. Ejecuta primero una auditoría.",
        )
    csv_bytes, filename, sha256_clean = stored
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-DataShield-SHA256": sha256_clean,
        },
    )
