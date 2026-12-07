export type Severity = "critical" | "high" | "medium" | "low";
export type VerdictStatus = "safe" | "warning" | "critical";
export type LayerStatus = "clean" | "warning" | "critical";
export type DemoMode = "healthy" | "corrupt" | "poisoned";

export interface Finding {
  id: string;
  row_index: number;
  layer: 1 | 2 | 3;
  layer_name: string;
  column: string;
  threat_type: string;
  severity: Severity;
  detected_value: string;
  diagnosis: string;
  row_data: Record<string, string>;
}

export interface ColumnHealth {
  column: string;
  inferred_type: string;
  health_score: number;
  null_count: number;
  contamination_count: number;
  outlier_count: number;
  semantic_issue_count: number;
  total_issues: number;
}

export interface PcaPoint {
  row_index: number;
  x: number;
  y: number;
  status: "Puro" | "Envenenado";
  anomaly_score: number;
  reason: string;
  preview: Record<string, string>;
}

export interface Pca3DData {
  x: number[];
  y: number[];
  z: number[];
  status: string[];
  row_num: number[];
}

export interface LayerMetrics {
  layer: 1 | 2 | 3 | 4;
  name: string;
  findings_count: number;
  critical_count: number;
  status: LayerStatus;
}

export interface PurificationSummary {
  original_rows: number;
  clean_rows: number;
  quarantined_rows: number;
  duplicates_removed: number;
  corrupt_rows_removed: number;
  poisoned_rows_removed: number;
  strings_normalized: number;
  casing_standardized: number;
  download_ready: boolean;
}

export interface AuditResponse {
  dataset_name: string;
  file_format: string;
  sha256_original: string;
  sha256_clean: string;
  audited_at: string;
  verdict_status: VerdictStatus;
  verdict_label: string;
  verdict_summary: string;
  purity_index: number;
  total_rows: number;
  total_columns: number;
  quarantined_rows: number;
  clean_rows: number;
  total_anomalies: number;
  severity_counts: Record<Severity, number>;
  layer_metrics: LayerMetrics[];
  pca_variance_ratio: number[];
  pca_points: PcaPoint[];
  pca_3d: Pca3DData;
  ml_skipped_reason?: string | null;
  column_health: ColumnHealth[];
  findings: Finding[];
  purification_summary: PurificationSummary;
}
