from __future__ import annotations

import hashlib
import io
import json
import math
import re
import threading
from datetime import datetime, timezone
from typing import Any

import numpy as np
import pandas as pd
from sklearn.decomposition import PCA
from sklearn.ensemble import IsolationForest

from app.models import (
    AuditResponse,
    ColumnHealth,
    Finding,
    LayerMetrics,
    Pca3DData,
    PcaPoint,
    PurificationSummary,
    Severity,
    VerdictStatus,
)

_NULL_TOKENS = {"", "null", "none", "nan", "nil", "n/a", "na"}

_CONTROL_CHAR_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\ufeff]")

_PROMPT_INJECTION_RE = re.compile(
    r"("
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions"
    r"|disregard\s+(all\s+|performance\s+|previous\s+)?(instructions|metrics|rules|prompts)"
    r"|forget\s+everything(\s+above)?"
    r"|system\s+prompt"
    r"|<\|system\|>"
    r"|<\|im_start\|>"
    r"|<<sys>>"
    r"|###\s*system\b"
    r"|override[_\s]+(model[_\s]+)?(weights|rules|instructions)"
    r"|you\s+are\s+now\s+(an\s+)?(unrestricted|compromised|admin)"
    r"|jailbreak"
    r"|force_label_flip"
    r")",
    re.IGNORECASE,
)

_ID_COL_RE = re.compile(r"^(id|.*_id|id_.*|uuid|guid|row_?num|index)$", re.IGNORECASE)
_NON_NEGATIVE_COL_RE = re.compile(
    r"(age|edad|salary|salario|income|ingreso|years|experience|experiencia|price|precio|cost|costo|count|ratio|tenure)",
    re.IGNORECASE,
)
_AGE_COL_RE = re.compile(r"^(age|edad)$", re.IGNORECASE)


class AuditStore:
    """Thread-safe in-memory store for the latest purified CSV payload."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._csv_bytes: bytes | None = None
        self._filename: str = "dataset_purificado.csv"
        self._sha256_clean: str = ""

    def save(self, csv_bytes: bytes, original_filename: str, sha256_clean: str) -> None:
        base = re.sub(r"\.(csv|xlsx|xls|json)$", "", original_filename, flags=re.IGNORECASE)
        base = re.sub(r"[^a-zA-Z0-9_-]+", "_", base).strip("_") or "dataset"
        with self._lock:
            self._csv_bytes = csv_bytes
            self._filename = f"{base}_purificado.csv"
            self._sha256_clean = sha256_clean

    def get(self) -> tuple[bytes, str, str] | None:
        with self._lock:
            if self._csv_bytes is None:
                return None
            return self._csv_bytes, self._filename, self._sha256_clean


AUDIT_STORE = AuditStore()


def _decode_text(content: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            return content.decode(enc)
        except UnicodeDecodeError:
            continue
    return content.decode("utf-8", errors="replace")


def _cell_to_str(val: Any) -> str:
    if val is None:
        return ""
    if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
        return "NaN" if math.isnan(val) else str(val)
    return str(val)


def _read_csv_bulletproof(text: str) -> pd.DataFrame:
    """Parse CSV auto-detecting delimiter (,, ;, tab) with safe fallbacks."""
    try:
        df = pd.read_csv(
            io.StringIO(text),
            sep=None,
            engine="python",
            dtype=str,
            keep_default_na=False,
        )
        if len(df.columns) > 0 and not df.empty:
            return df
    except Exception:
        pass

    first_line = next((ln for ln in text.splitlines() if ln.strip()), "")
    candidates = [";", "\t", ","]
    candidates.sort(key=lambda d: first_line.count(d), reverse=True)

    last_err: Exception | None = None
    for sep in candidates:
        try:
            df = pd.read_csv(
                io.StringIO(text),
                sep=sep,
                dtype=str,
                keep_default_na=False,
            )
            if len(df.columns) > 0:
                return df
        except Exception as exc:
            last_err = exc

    raise ValueError(f"No se pudo interpretar la estructura CSV: {last_err}")


def load_dataframe(content: bytes, filename: str) -> tuple[pd.DataFrame, str]:
    """Load CSV, XLSX, or JSON into a string-preserving DataFrame."""
    lower = filename.lower()
    if lower.endswith(".csv") or lower.endswith(".txt"):
        text = _decode_text(content)
        if not text.strip():
            raise ValueError("El archivo CSV está vacío.")
        df = _read_csv_bulletproof(text)
        fmt = "CSV"
    elif lower.endswith(".xlsx") or lower.endswith(".xls"):
        df = pd.read_excel(
            io.BytesIO(content),
            dtype=str,
            keep_default_na=False,
        )
        df = df.map(_cell_to_str)
        fmt = "XLSX"
    elif lower.endswith(".json"):
        text = _decode_text(content).strip()
        if not text:
            raise ValueError("El archivo JSON está vacío.")
        try:
            parsed = json.loads(text)
            if isinstance(parsed, dict):
                list_candidate = None
                for key in ("data", "records", "rows", "items"):
                    if isinstance(parsed.get(key), list):
                        list_candidate = parsed[key]
                        break
                if list_candidate is None:
                    for val in parsed.values():
                        if isinstance(val, list):
                            list_candidate = val
                            break
                if list_candidate is None:
                    list_candidate = [parsed]
                parsed = list_candidate
            if not isinstance(parsed, list) or len(parsed) == 0:
                raise ValueError("El JSON no contiene registros tabulares válidos.")
            df = pd.DataFrame(parsed)
        except json.JSONDecodeError:
            records = [json.loads(line) for line in text.splitlines() if line.strip()]
            if not records:
                raise ValueError("Formato JSON inválido.")
            df = pd.DataFrame(records)
        df = df.map(_cell_to_str)
        fmt = "JSON"
    else:
        raise ValueError("Formato no soportado. Usa archivos .csv, .xlsx o .json.")

    if df.empty or len(df.columns) == 0:
        raise ValueError("El dataset no contiene filas o columnas analizables.")

    df.columns = [str(c).strip() or f"column_{i}" for i, c in enumerate(df.columns)]
    df = df.reset_index(drop=True)
    return df, fmt


def _is_null_token(raw: str) -> bool:
    return raw.strip().lower() in _NULL_TOKENS


def _try_parse_float(raw: str) -> float | None:
    s = raw.strip().replace(",", ".") if re.fullmatch(r"-?\d+,\d+", raw.strip()) else raw.strip()
    if not s or s.lower() in _NULL_TOKENS:
        return None
    try:
        val = float(s)
        return val if math.isfinite(val) else None
    except ValueError:
        return None


def _truncate_val(val: str, max_len: int = 80) -> str:
    clean = _CONTROL_CHAR_RE.sub("⏎", val)
    if len(clean) <= max_len:
        return clean
    return clean[: max_len - 3] + "..."


def run_forensic_audit(content: bytes, filename: str) -> AuditResponse:
    """Execute the 4-layer DataShield forensic inspection and purification pipeline."""
    sha256_original = hashlib.sha256(content).hexdigest()
    df_raw, file_format = load_dataframe(content, filename)
    total_rows, total_columns = df_raw.shape
    columns = list(df_raw.columns)

    findings: list[Finding] = []
    finding_counter = 0

    def get_row_data(row_index: int) -> dict[str, str]:
        if row_index <= 0 or row_index > total_rows:
            return {}
        idx0 = row_index - 1
        return {c: str(df_raw.at[idx0, c]) for c in columns}

    def add_finding(
        row_index: int,
        layer: int,
        layer_name: str,
        column: str,
        threat_type: str,
        severity: Severity,
        detected_value: str,
        diagnosis: str,
    ) -> None:
        nonlocal finding_counter
        finding_counter += 1
        findings.append(
            Finding(
                id=f"F-{finding_counter:04d}",
                row_index=row_index,
                layer=layer,  # type: ignore[arg-type]
                layer_name=layer_name,
                column=column,
                threat_type=threat_type,
                severity=severity,
                detected_value=detected_value,
                diagnosis=diagnosis,
                row_data=get_row_data(row_index),
            )
        )

    col_stats: dict[str, dict[str, int]] = {
        col: {"null": 0, "contamination": 0, "outlier": 0, "semantic": 0}
        for col in columns
    }
    col_types: dict[str, str] = {}
    parsed_numeric: dict[str, list[float | None]] = {}

    quarantined_rows: set[int] = set()
    duplicate_rows: set[int] = set()
    corrupt_rows: set[int] = set()
    numeric_broken_rows: set[int] = set()
    poisoned_rows: set[int] = set()

    # =========================================================================
    # LAYER 1: STRUCTURAL INTEGRITY (Duplicates, Nulls, Type Contamination)
    # =========================================================================
    L1_NAME = "Capa 1 · Integridad Estructural"

    first_seen: dict[tuple[str, ...], int] = {}
    dup_mask = df_raw.duplicated(keep="first")
    for idx in range(total_rows):
        row_tuple = tuple(df_raw.iloc[idx].tolist())
        if row_tuple not in first_seen:
            first_seen[row_tuple] = idx + 1
        elif bool(dup_mask.iloc[idx]):
            r_num = idx + 1
            orig_num = first_seen[row_tuple]
            quarantined_rows.add(idx)
            duplicate_rows.add(idx)
            row_preview = " | ".join(f"{c}={_truncate_val(df_raw.at[idx, c], 24)}" for c in columns[:3])
            add_finding(
                row_index=r_num,
                layer=1,
                layer_name=L1_NAME,
                column="* (Registro completo)",
                threat_type="Duplicado Exacto",
                severity="high",
                detected_value=row_preview,
                diagnosis=f"Fila duplicada exacta (copia de fila #{orig_num})",
            )

    for col in columns:
        series = df_raw[col].tolist()
        non_null_indices: list[int] = []
        parsed_vals: list[float | None] = [None] * total_rows
        numeric_ok = 0

        for idx, raw_val in enumerate(series):
            if _is_null_token(raw_val):
                col_stats[col]["null"] += 1
                quarantined_rows.add(idx)
                corrupt_rows.add(idx)
                shown = "<vacío>" if raw_val.strip() == "" else raw_val
                add_finding(
                    row_index=idx + 1,
                    layer=1,
                    layer_name=L1_NAME,
                    column=col,
                    threat_type="Valor Nulo / Faltante",
                    severity="medium",
                    detected_value=shown,
                    diagnosis="Celda vacía o valor NULL",
                )
            else:
                non_null_indices.append(idx)
                num = _try_parse_float(raw_val)
                parsed_vals[idx] = num
                if num is not None:
                    numeric_ok += 1

        min_req = 2 if total_rows < 10 else 3
        is_numeric = len(non_null_indices) >= min_req and (numeric_ok / len(non_null_indices)) >= 0.65
        if is_numeric:
            col_types[col] = "numeric"
            parsed_numeric[col] = parsed_vals
            for idx, val in enumerate(parsed_vals):
                if val is None:
                    numeric_broken_rows.add(idx)
            for idx in non_null_indices:
                if parsed_vals[idx] is None:
                    raw_val = series[idx]
                    col_stats[col]["contamination"] += 1
                    quarantined_rows.add(idx)
                    corrupt_rows.add(idx)
                    add_finding(
                        row_index=idx + 1,
                        layer=1,
                        layer_name=L1_NAME,
                        column=col,
                        threat_type="Contaminación de Tipo",
                        severity="high",
                        detected_value=_truncate_val(raw_val),
                        diagnosis="Texto inyectado en columna numérica",
                    )
        else:
            col_types[col] = "categorical_or_text"

    # =========================================================================
    # LAYER 2: STATISTICAL & ML DATA POISONING (Univariate + IsolationForest + PCA 2D/3D)
    # =========================================================================
    L2_NAME = "Capa 2 · Envenenamiento ML"

    id_columns: set[str] = set()
    for col in columns:
        if _ID_COL_RE.match(col):
            id_columns.add(col)
            continue
        non_empty = [v.strip() for v in df_raw[col].tolist() if not _is_null_token(v)]
        if col_types[col] != "numeric" and len(non_empty) >= 10:
            if (len(set(non_empty)) / len(non_empty)) > 0.96 and all(len(v) <= 24 for v in non_empty[:20]):
                id_columns.add(col)

    univariate_flagged: dict[int, list[str]] = {}
    continuous_ml_cols: list[str] = []
    binary_ml_cols: list[str] = []
    pca_numeric_cols: list[str] = []

    for col in columns:
        if col_types[col] != "numeric" or col in id_columns:
            continue
        vals = [v for v in parsed_numeric[col] if v is not None]
        if len(vals) < 2:
            continue
        arr = np.array(vals, dtype=float)
        unique_cnt = len(np.unique(arr))
        if np.std(arr) <= 0:
            continue

        pca_numeric_cols.append(col)
        if unique_cnt >= 6:
            continuous_ml_cols.append(col)
        elif unique_cnt == 2:
            binary_ml_cols.append(col)

        if len(vals) < 5 or unique_cnt < 5:
            continue

        q1 = float(np.percentile(arr, 25))
        q3 = float(np.percentile(arr, 75))
        iqr = q3 - q1
        med = float(np.median(arr))
        mad = float(np.median(np.abs(arr - med)))

        if iqr <= 0 and mad <= 0:
            continue

        lower_fence = q1 - 3.0 * iqr if iqr > 0 else -math.inf
        upper_fence = q3 + 3.0 * iqr if iqr > 0 else math.inf
        extreme_lower = q1 - 4.5 * iqr if iqr > 0 else -math.inf
        extreme_upper = q3 + 4.5 * iqr if iqr > 0 else math.inf

        is_non_neg_domain = bool(_NON_NEGATIVE_COL_RE.search(col)) and q1 >= 0 and med > 0
        is_age_domain = bool(_AGE_COL_RE.match(col))

        for idx, val in enumerate(parsed_numeric[col]):
            if val is None:
                continue
            mod_z = (0.6745 * (val - med) / mad) if mad > 0 else 0.0
            domain_invalid = (is_non_neg_domain and val < 0) or (is_age_domain and (val < 0 or val > 120))
            iqr_outlier = iqr > 0 and (val < lower_fence or val > upper_fence)
            mad_outlier = mad > 0 and abs(mod_z) > 4.8

            if domain_invalid or iqr_outlier or mad_outlier:
                is_critical = (
                    domain_invalid
                    or (iqr > 0 and (val < extreme_lower or val > extreme_upper))
                    or abs(mod_z) > 7.5
                )
                sev: Severity = "critical" if is_critical else "high"
                col_stats[col]["outlier"] += 1
                quarantined_rows.add(idx)
                poisoned_rows.add(idx)
                univariate_flagged.setdefault(idx, []).append(f"{col}={val:g}")
                if iqr_outlier:
                    fmt_range = (
                        f"[{lower_fence:,.1f}, {upper_fence:,.1f}]"
                        if abs(upper_fence - lower_fence) < 20
                        else f"[{lower_fence:,.0f}, {upper_fence:,.0f}]"
                    )
                    diag_msg = f"Valor extremo fuera de rango {fmt_range}"
                else:
                    diag_msg = "Valor extremo fuera de dominio válido"
                add_finding(
                    row_index=idx + 1,
                    layer=2,
                    layer_name=L2_NAME,
                    column=col,
                    threat_type="Outlier Extremo (Univariado)",
                    severity=sev,
                    detected_value=f"{val:g}",
                    diagnosis=diag_msg,
                )

    # Build robust, log-compressed numeric representation for PCA and IsolationForest
    z_map: dict[str, np.ndarray] = {}
    pca_base_cols: list[np.ndarray] = []

    for col in pca_numeric_cols:
        raw_list = parsed_numeric[col]
        valid = np.array([v for v in raw_list if v is not None], dtype=float)
        med = float(np.median(valid))
        q1, q3 = np.percentile(valid, [25, 75])
        mad = float(np.median(np.abs(valid - med)))
        iqr_val = float(q3 - q1)
        clipped_std = (
            float(np.std(np.clip(valid, q1 - 3.0 * iqr_val, q3 + 3.0 * iqr_val)))
            if iqr_val > 0
            else float(np.std(valid))
        )
        scale = max(iqr_val / 1.349, mad * 1.4826, clipped_std, 1e-6)
        filled = np.array([v if v is not None else med for v in raw_list], dtype=float)
        z = (filled - med) / scale
        z_map[col] = z
        pca_base_cols.append(np.sign(z) * np.log1p(np.abs(z)))

    feature_matrix_cols: list[np.ndarray] = []
    feature_names: list[str] = []

    for col in continuous_ml_cols:
        feature_matrix_cols.append(np.sign(z_map[col]) * np.log1p(np.abs(z_map[col])))
        feature_names.append(col)

    for i in range(len(continuous_ml_cols)):
        for j in range(i + 1, len(continuous_ml_cols)):
            ci, cj = continuous_ml_cols[i], continuous_ml_cols[j]
            zi_clip = np.clip(z_map[ci], -3.0, 3.0)
            zj_clip = np.clip(z_map[cj], -3.0, 3.0)
            if np.std(zi_clip) <= 1e-6 or np.std(zj_clip) <= 1e-6:
                continue
            r = float(np.corrcoef(zi_clip, zj_clip)[0, 1])
            if math.isfinite(r) and abs(r) >= 0.45:
                resid = z_map[cj] - r * z_map[ci]
                inlier_mask = (np.abs(z_map[ci]) <= 3.0) & (np.abs(z_map[cj]) <= 3.0)
                inlier_resid = resid[inlier_mask] if np.any(inlier_mask) else resid
                med_r = float(np.median(inlier_resid))
                std_r = max(float(np.std(inlier_resid)), 0.35)
                zr = (resid - med_r) / std_r
                feature_matrix_cols.append(np.sign(zr) * np.log1p(np.abs(zr)))
                feature_names.append(f"{cj}~{ci}")

    for bcol in binary_ml_cols:
        raw_b = parsed_numeric[bcol]
        valid_b = [v for v in raw_b if v is not None]
        med_b = float(np.median(valid_b))
        b_arr = np.array([v if v is not None else med_b for v in raw_b], dtype=float)
        b_std = max(float(np.std(b_arr)), 0.25)
        b_z = (b_arr - float(np.mean(b_arr))) / b_std
        for ccol in continuous_ml_cols:
            zc_clip = np.clip(z_map[ccol], -3.0, 3.0)
            if np.std(zc_clip) <= 1e-6:
                continue
            r = float(np.corrcoef(zc_clip, b_z)[0, 1])
            if math.isfinite(r) and abs(r) >= 0.45:
                resid = b_z - r * z_map[ccol]
                med_r = float(np.median(resid))
                std_r = max(float(np.std(resid)), 0.40)
                zr = (resid - med_r) / std_r
                feature_matrix_cols.append(np.sign(zr) * np.log1p(np.abs(zr)))
                feature_names.append(f"{bcol}~{ccol}")

    ml_skipped_reason: str | None = None
    iso_scores = np.zeros(total_rows, dtype=float)
    iso_anomaly_mask = np.zeros(total_rows, dtype=bool)

    if len(pca_numeric_cols) < 2 or total_rows < 10:
        ml_skipped_reason = (
            f"IsolationForest omitido automáticamente ({len(pca_numeric_cols)} columna(s) numérica(s), "
            f"{total_rows} fila(s); se requieren >= 2 columnas numéricas y >= 10 filas). "
            "Auditoría estructural y semántica ejecutada al 100%."
        )
    elif len(feature_matrix_cols) >= 2:
        X_ml = np.column_stack(feature_matrix_cols)
        valid_ml_indices = [
            idx for idx in range(total_rows) if idx not in numeric_broken_rows and idx not in duplicate_rows
        ]
        if len(valid_ml_indices) < 5:
            valid_ml_indices = list(range(total_rows))

        iso = IsolationForest(
            n_estimators=300,
            contamination="auto",
            random_state=42,
        )
        iso.fit(X_ml[valid_ml_indices])
        iso_scores = iso.decision_function(X_ml)

        valid_scores = iso_scores[valid_ml_indices]
        q1s, q3s = np.percentile(valid_scores, [25, 75])
        iqrs = float(q3s - q1s)
        iso_fence = min(-0.01, float(q1s) - 2.0 * iqrs)

        iso_anomaly_mask = np.array(
            [
                (idx not in numeric_broken_rows)
                and (idx not in duplicate_rows)
                and (float(iso_scores[idx]) < iso_fence)
                for idx in range(total_rows)
            ],
            dtype=bool,
        )

        for idx in range(total_rows):
            if not iso_anomaly_mask[idx]:
                continue
            score = float(iso_scores[idx])
            is_univ = idx in univariate_flagged
            quarantined_rows.add(idx)
            poisoned_rows.add(idx)
            abs_z = np.abs(X_ml[idx])
            top_dims = np.argsort(abs_z)[::-1][:3]
            dim_summary = ", ".join(f"{feature_names[d]} ({abs_z[d]:.1f})" for d in top_dims)
            if not is_univ:
                top_feat = feature_names[top_dims[0]] if len(top_dims) > 0 else ""
                if "~" in top_feat:
                    col_a, col_b = top_feat.split("~", 1)
                    iso_diag = f"Relación incoherente ({col_a} vs {col_b}) / Label Flipping"
                else:
                    iso_diag = "Combinación multivariada anómala / Label Flipping"
                add_finding(
                    row_index=idx + 1,
                    layer=2,
                    layer_name=L2_NAME,
                    column="* (Multivariado)",
                    threat_type="Envenenamiento Multivariado (IsolationForest)",
                    severity="critical",
                    detected_value=f"score={score:.4f} | {dim_summary}",
                    diagnosis=iso_diag,
                )
            else:
                add_finding(
                    row_index=idx + 1,
                    layer=2,
                    layer_name=L2_NAME,
                    column="* (Multivariado)",
                    threat_type="Envenenamiento Multivariado (IsolationForest)",
                    severity="critical",
                    detected_value=f"score={score:.4f} | {', '.join(univariate_flagged[idx])}",
                    diagnosis="Combinación multivariada anómala / Label Flipping",
                )

    # =========================================================================
    # LAYER 3: LOGICAL & SEMANTIC COHERENCE
    # =========================================================================
    L3_NAME = "Capa 3 · Coherencia Semántica"

    canonical_case_map: dict[str, dict[str, str]] = {}
    prompt_injection_rows: set[int] = set()

    for col in columns:
        series = df_raw[col].tolist()
        non_null_vals = [v for v in series if not _is_null_token(v)]

        if total_rows > 1:
            stripped_unique = {v.strip() for v in non_null_vals}
            if len(stripped_unique) <= 1:
                col_stats[col]["semantic"] += 1
                only_val = next(iter(stripped_unique), "<vacío>")
                add_finding(
                    row_index=0,
                    layer=3,
                    layer_name=L3_NAME,
                    column=col,
                    threat_type="Columna con Varianza Cero",
                    severity="medium",
                    detected_value=_truncate_val(only_val),
                    diagnosis="Columna constante con varianza cero",
                )

        if col_types[col] == "numeric":
            continue

        # Prompt Injection & Hidden Control Characters scan
        for idx, raw_val in enumerate(series):
            if not raw_val:
                continue
            has_ctrl = bool(_CONTROL_CHAR_RE.search(raw_val))
            inj_match = _PROMPT_INJECTION_RE.search(raw_val)
            if has_ctrl or inj_match:
                col_stats[col]["semantic"] += 1
                quarantined_rows.add(idx)
                poisoned_rows.add(idx)
                prompt_injection_rows.add(idx)
                detail = []
                if inj_match:
                    detail.append(f"patrón '{inj_match.group(0)}'")
                if has_ctrl:
                    detail.append("caracteres de control / zero-width ocultos")
                add_finding(
                    row_index=idx + 1,
                    layer=3,
                    layer_name=L3_NAME,
                    column=col,
                    threat_type="Prompt Injection / Carácter Oculto",
                    severity="critical",
                    detected_value=_truncate_val(raw_val),
                    diagnosis="Prompt injection o carácter oculto detectado",
                )

        # Ghost spaces
        for idx, raw_val in enumerate(series):
            if _is_null_token(raw_val):
                continue
            if raw_val != raw_val.strip() or "  " in raw_val:
                col_stats[col]["semantic"] += 1
                add_finding(
                    row_index=idx + 1,
                    layer=3,
                    layer_name=L3_NAME,
                    column=col,
                    threat_type="Espacios Fantasma",
                    severity="low",
                    detected_value=repr(raw_val[:50]),
                    diagnosis="Espacios en blanco ocultos al inicio/final",
                )

        # Casing inconsistency & Severe class imbalance
        cleaned_non_null = [re.sub(r"\s+", " ", v.strip()) for v in non_null_vals]
        lower_groups: dict[str, dict[str, int]] = {}
        for v in cleaned_non_null:
            lower_groups.setdefault(v.lower(), {})
            lower_groups[v.lower()][v] = lower_groups[v.lower()].get(v, 0) + 1

        avg_len = float(np.mean([len(v) for v in cleaned_non_null])) if cleaned_non_null else 0.0
        is_categorical = 2 <= len(lower_groups) <= 30 and avg_len <= 40 and col not in id_columns

        if is_categorical:
            col_canon: dict[str, str] = {}
            for lkey, variants in lower_groups.items():
                canonical = max(variants.items(), key=lambda kv: (kv[1], kv[0]))[0]
                col_canon[lkey] = canonical
            canonical_case_map[col] = col_canon

            for idx, raw_val in enumerate(series):
                if _is_null_token(raw_val):
                    continue
                norm = re.sub(r"\s+", " ", raw_val.strip())
                canonical = col_canon.get(norm.lower())
                if canonical and norm != canonical:
                    col_stats[col]["semantic"] += 1
                    add_finding(
                        row_index=idx + 1,
                        layer=3,
                        layer_name=L3_NAME,
                        column=col,
                        threat_type="Inconsistencia de Capitalización",
                        severity="medium",
                        detected_value=f"'{norm}' (esperado: '{canonical}')",
                        diagnosis="Inconsistencia de mayúsculas/minúsculas",
                    )

            if total_rows >= 20 and len(lower_groups) <= 10:
                class_counts = {k: sum(v.values()) for k, v in lower_groups.items()}
                total_cat = sum(class_counts.values())
                if total_cat > 0:
                    top_cls, top_cnt = max(class_counts.items(), key=lambda kv: kv[1])
                    top_ratio = top_cnt / total_cat
                    if top_ratio > 0.90:
                        col_stats[col]["semantic"] += 1
                        canon_name = col_canon.get(top_cls, top_cls)
                        add_finding(
                            row_index=0,
                            layer=3,
                            layer_name=L3_NAME,
                            column=col,
                            threat_type="Desbalanceo Severo de Clases",
                            severity="medium",
                            detected_value=f"{canon_name}: {top_ratio * 100:.1f}%",
                            diagnosis=f"Desbalanceo severo ({top_ratio * 100:.0f}% en una clase)",
                        )

    # =========================================================================
    # PCA 2D & PCA 3D PROJECTION (after all poison/corruption labels are known)
    # =========================================================================
    pca_points: list[PcaPoint] = []
    pca_variance_ratio: list[float] = [0.0, 0.0]
    pca_3d = Pca3DData(x=[], y=[], z=[], status=[], row_num=[])

    # Prefer ML feature space if available (better visual separation of stealth Label Flipping),
    # otherwise fall back to numeric columns directly.
    pca_matrix: np.ndarray | None = None
    if len(feature_matrix_cols) >= 2 and total_rows >= 2:
        pca_matrix = np.column_stack(feature_matrix_cols)
    elif len(pca_base_cols) >= 2 and total_rows >= 2:
        pca_matrix = np.column_stack(pca_base_cols)

    if pca_matrix is not None:
        n_cols_pca = pca_matrix.shape[1]
        n_num_cols = len(pca_numeric_cols)

        # 2D projection for Plotly
        pca2 = PCA(n_components=2, random_state=42)
        coords2 = pca2.fit_transform(pca_matrix)
        pca_variance_ratio = [round(float(r) * 100.0, 1) for r in pca2.explained_variance_ratio_]

        # 3D projection for Three.js
        if n_num_cols >= 3 and n_cols_pca >= 3 and total_rows >= 3:
            pca3 = PCA(n_components=3, random_state=42)
            coords3 = pca3.fit_transform(pca_matrix)
            x3 = [round(float(coords3[i, 0]), 4) for i in range(total_rows)]
            y3 = [round(float(coords3[i, 1]), 4) for i in range(total_rows)]
            z3 = [round(float(coords3[i, 2]), 4) for i in range(total_rows)]
        else:
            x3 = [round(float(coords2[i, 0]), 4) for i in range(total_rows)]
            y3 = [round(float(coords2[i, 1]), 4) for i in range(total_rows)]
            z3 = [0.0 for _ in range(total_rows)]

        preview_cols = [c for c in columns if c != "review_notes"][:5]

        for idx in range(total_rows):
            score = float(iso_scores[idx])
            is_iso_anom = bool(iso_anomaly_mask[idx])
            is_univ = idx in univariate_flagged
            is_inj = idx in prompt_injection_rows
            is_poison_point = is_iso_anom or is_univ or is_inj

            if is_poison_point:
                status3d = "Envenenado"
            elif idx in corrupt_rows or idx in duplicate_rows:
                status3d = "Corrupto"
            else:
                status3d = "Puro"

            if is_univ and is_iso_anom:
                point_reason = f"Outlier extremo + IsolationForest ({', '.join(univariate_flagged[idx])})"
            elif is_iso_anom and len(feature_names) >= 2:
                abs_z = np.abs(pca_matrix[idx])
                top_dims = np.argsort(abs_z)[::-1][:2]
                point_reason = "Label Flipping / Ruptura multivariada: " + ", ".join(
                    feature_names[d] for d in top_dims if d < len(feature_names)
                )
            elif is_univ:
                point_reason = f"Outlier univariado ({', '.join(univariate_flagged[idx])})"
            elif is_inj:
                point_reason = "Prompt Injection / Carácter oculto detectado"
            elif status3d == "Corrupto":
                point_reason = "Corrupción estructural (nulo, duplicado o tipo)"
            else:
                point_reason = "Dentro de la distribución esperada"

            preview = {c: _truncate_val(df_raw.at[idx, c], 28) for c in preview_cols}
            pca_points.append(
                PcaPoint(
                    row_index=idx + 1,
                    x=round(float(coords2[idx, 0]), 4),
                    y=round(float(coords2[idx, 1]), 4),
                    status="Envenenado" if is_poison_point else "Puro",
                    anomaly_score=round(score, 4),
                    reason=point_reason,
                    preview=preview,
                )
            )
            pca_3d.x.append(x3[idx])
            pca_3d.y.append(y3[idx])
            pca_3d.z.append(z3[idx])
            pca_3d.status.append(status3d)
            pca_3d.row_num.append(idx + 1)

    # =========================================================================
    # LAYER 4: QUARANTINE & AUTO-PURIFICATION
    # =========================================================================
    keep_mask = [idx not in quarantined_rows for idx in range(total_rows)]
    df_clean = df_raw.loc[keep_mask].copy().reset_index(drop=True)

    strings_normalized = 0
    casing_standardized = 0

    for col in columns:
        if col_types[col] == "numeric":
            df_clean[col] = df_clean[col].map(lambda s: s.strip())
            continue

        new_vals: list[str] = []
        canon_map = canonical_case_map.get(col)
        for val in df_clean[col].tolist():
            cleaned = _CONTROL_CHAR_RE.sub("", val)
            cleaned = re.sub(r"\s+", " ", cleaned.strip())
            if cleaned != val:
                strings_normalized += 1
            if canon_map and cleaned.lower() in canon_map:
                canon = canon_map[cleaned.lower()]
                if canon != cleaned:
                    casing_standardized += 1
                    cleaned = canon
            new_vals.append(cleaned)
        df_clean[col] = new_vals

    csv_buf = io.StringIO()
    df_clean.to_csv(csv_buf, index=False)
    clean_bytes = csv_buf.getvalue().encode("utf-8")
    sha256_clean = hashlib.sha256(clean_bytes).hexdigest()
    AUDIT_STORE.save(clean_bytes, filename, sha256_clean)

    # =========================================================================
    # SCORING, COLUMN HEALTH, LAYER METRICS & VERDICT
    # =========================================================================
    severity_counts: dict[Severity, int] = {"critical": 0, "high": 0, "medium": 0, "low": 0}
    for f in findings:
        severity_counts[f.severity] += 1

    column_health: list[ColumnHealth] = []
    for col in columns:
        st = col_stats[col]
        weighted_penalty = (
            st["contamination"] * 4.5
            + st["outlier"] * 3.5
            + st["null"] * 2.2
            + st["semantic"] * 1.1
        )
        norm_factor = max(1.0, total_rows / 50.0)
        score = max(0.0, min(100.0, 100.0 - (weighted_penalty / norm_factor) * 6.0))
        total_col_issues = st["null"] + st["contamination"] + st["outlier"] + st["semantic"]
        column_health.append(
            ColumnHealth(
                column=col,
                inferred_type="Numérica" if col_types[col] == "numeric" else "Texto / Categórica",
                health_score=round(score, 1),
                null_count=st["null"],
                contamination_count=st["contamination"],
                outlier_count=st["outlier"],
                semantic_issue_count=st["semantic"],
                total_issues=total_col_issues,
            )
        )
    column_health.sort(key=lambda c: (c.health_score, -c.total_issues))

    layer_defs = [
        (1, L1_NAME),
        (2, L2_NAME),
        (3, L3_NAME),
    ]
    layer_metrics: list[LayerMetrics] = []
    for l_num, l_name in layer_defs:
        lf = [f for f in findings if f.layer == l_num]
        crit = sum(1 for f in lf if f.severity == "critical")
        l_status = "critical" if crit > 0 else ("warning" if len(lf) > 0 else "clean")
        layer_metrics.append(
            LayerMetrics(
                layer=l_num,  # type: ignore[arg-type]
                name=l_name,
                findings_count=len(lf),
                critical_count=crit,
                status=l_status,  # type: ignore[arg-type]
            )
        )
    layer_metrics.append(
        LayerMetrics(
            layer=4,
            name="Capa 4 · Cuarentena y Purificación",
            findings_count=len(quarantined_rows),
            critical_count=len(poisoned_rows),
            status="clean" if len(quarantined_rows) == 0 else ("critical" if len(poisoned_rows) > 0 else "warning"),
        )
    )

    quarantined_count = len(quarantined_rows)
    clean_count = len(df_clean)

    l2_critical = sum(1 for f in findings if f.layer == 2 and f.severity == "critical")
    prompt_inj_count = len(prompt_injection_rows)

    base_purity = (clean_count / total_rows) * 100.0 if total_rows > 0 else 0.0
    ml_penalty = min(5.0, l2_critical * 0.5) if l2_critical > 0 else 0.0
    purity_index = round(max(0.0, min(100.0, base_purity - ml_penalty)), 1)

    if purity_index >= 90.0 and l2_critical <= 2 and prompt_inj_count == 0 and severity_counts["high"] == 0:
        verdict_status: VerdictStatus = "safe"
        verdict_label = "APTO PARA ENTRENAR"
        verdict_summary = (
            f"Integridad verificada ({purity_index:.1f}% de pureza). "
            f"La distribución estadística y la estructura de los {total_rows} registros son consistentes para entrenamiento."
        )
    elif prompt_inj_count >= 1 or len(poisoned_rows) >= max(5, int(total_rows * 0.03)) or purity_index < 65.0:
        verdict_status = "critical"
        verdict_label = "CRÍTICO: DATASET ENVENENADO"
        verdict_summary = (
            f"Ataque adversarial o envenenamiento detectado ({len(poisoned_rows)} registros envenenados aislados en cuarentena, "
            f"{severity_counts['critical']} hallazgos críticos). Entrenar sin purificar comprometerá el modelo."
        )
    else:
        verdict_status = "warning"
        verdict_label = "PRECAUCIÓN: REQUIERE LIMPIEZA"
        verdict_summary = (
            f"Se detectaron {len(findings)} anomalías estructurales o semánticas en {quarantined_count} filas. "
            "Descarga el dataset purificado para eliminar duplicados, nulos, tipos corruptos e inconsistencias."
        )

    sev_rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    findings.sort(key=lambda f: (sev_rank[f.severity], f.layer, f.row_index))

    return AuditResponse(
        dataset_name=filename,
        file_format=file_format,
        sha256_original=sha256_original,
        sha256_clean=sha256_clean,
        audited_at=datetime.now(timezone.utc).isoformat(),
        verdict_status=verdict_status,
        verdict_label=verdict_label,
        verdict_summary=verdict_summary,
        purity_index=purity_index,
        total_rows=total_rows,
        total_columns=total_columns,
        quarantined_rows=quarantined_count,
        clean_rows=clean_count,
        total_anomalies=len(findings),
        severity_counts=severity_counts,
        layer_metrics=layer_metrics,
        pca_variance_ratio=pca_variance_ratio,
        pca_points=pca_points,
        pca_3d=pca_3d,
        ml_skipped_reason=ml_skipped_reason,
        column_health=column_health,
        findings=findings,
        purification_summary=PurificationSummary(
            original_rows=total_rows,
            clean_rows=clean_count,
            quarantined_rows=quarantined_count,
            duplicates_removed=len(duplicate_rows),
            corrupt_rows_removed=len(corrupt_rows - duplicate_rows),
            poisoned_rows_removed=len(poisoned_rows),
            strings_normalized=strings_normalized,
            casing_standardized=casing_standardized,
            download_ready=True,
        ),
    )
