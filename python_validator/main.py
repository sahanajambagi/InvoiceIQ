"""Standalone FastAPI + Pydantic validation service for InvoiceIQ."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from schemas import InvoiceExtraction, ValidationResult
from validator import validate_invoice

app = FastAPI(
    title="InvoiceIQ Pydantic Validation Service",
    description="Schema enforcement and rule-based financial validation for extracted invoice JSON.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "engine": "pydantic-fastapi"}


@app.post("/validate", response_model=ValidationResult)
def validate_endpoint(payload: InvoiceExtraction) -> ValidationResult:
    return validate_invoice(payload)
