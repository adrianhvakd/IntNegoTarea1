from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

Severity = Literal["critical", "high", "medium", "low"]
VerdictStatus = Literal["safe", "warning", "critical"]
LayerStatus = Literal["clean", "warning", "critical"]
PcaPointStatus = Literal["Puro", "Envenenado"]


class Finding(BaseModel):
    id: str
    row_index: int = Field(..., description="1-based row index; 0 indicates dataset/column-level finding")
    layer: Literal[1, 2, 3]
    layer_name: str
    column: str
    threat_type: str
    severity: Severity
    detected_value: str
    diagnosis: str
    row_data: dict[str, str] = Field(default_factory=dict)


class ColumnHealth(BaseModel):
    column: str
    inferred_type: str
    health_score: float
    null_count: int
    contamination_count: int
    outlier_count: int
    semantic_issue_count: int
    total_issues: int


class PcaPoint(BaseModel):
    row_index: int
    x: float
    y: float
    status: PcaPointStatus
    anomaly_score: float
    reason: str
    preview: dict[str, str]


class Pca3DData(BaseModel):
    x: list[float]
    y: list[float]
    z: list[float]
    status: list[str]
    row_num: list[int]


class LayerMetrics(BaseModel):
    layer: Literal[1, 2, 3, 4]
    name: str
    findings_count: int
    critical_count: int
    status: LayerStatus


class PurificationSummary(BaseModel):
    original_rows: int
    clean_rows: int
    quarantined_rows: int
    duplicates_removed: int
    corrupt_rows_removed: int
    poisoned_rows_removed: int
    strings_normalized: int
    casing_standardized: int
    download_ready: bool


class AuditResponse(BaseModel):
    dataset_name: str
    file_format: str
    sha256_original: str
    sha256_clean: str
    audited_at: str
    verdict_status: VerdictStatus
    verdict_label: str
    verdict_summary: str
    purity_index: float
    total_rows: int
    total_columns: int
    quarantined_rows: int
    clean_rows: int
    total_anomalies: int
    severity_counts: dict[Severity, int]
    layer_metrics: list[LayerMetrics]
    pca_variance_ratio: list[float]
    pca_points: list[PcaPoint]
    pca_3d: Pca3DData
    ml_skipped_reason: str | None = None
    column_health: list[ColumnHealth]
    findings: list[Finding]
    purification_summary: PurificationSummary
