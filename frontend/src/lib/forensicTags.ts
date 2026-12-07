import type { Severity } from "@/types/audit";

export interface FailureTagMeta {
  tag: string;
  badgeClass: string;
}

const THREAT_TAG_MAP: Record<string, string> = {
  "Valor Nulo / Faltante": "NULO",
  "Contaminación de Tipo": "TIPO INVÁLIDO",
  "Duplicado Exacto": "DUPLICADO",
  "Outlier Extremo (Univariado)": "OUTLIER",
  "Envenenamiento Multivariado (IsolationForest)": "ENVENENADO ML",
  "Prompt Injection / Carácter Oculto": "PROMPT INJECTION",
  "Espacios Fantasma": "ESPACIO OCULTO",
  "Inconsistencia de Capitalización": "MAYÚSCULAS",
  "Columna con Varianza Cero": "VARIANZA CERO",
  "Desbalanceo Severo de Clases": "DESBALANCEO",
};

const SEVERITY_STYLE_MAP: Record<Severity, string> = {
  critical: "border-red-500/60 bg-red-950/60 text-red-400",
  high: "border-red-500/45 bg-red-950/40 text-red-300",
  medium: "border-amber-500/50 bg-amber-950/40 text-amber-300",
  low: "border-zinc-700 bg-zinc-900 text-zinc-300",
};

export function getFailureTag(threatType: string, severity: Severity): FailureTagMeta {
  return {
    tag: THREAT_TAG_MAP[threatType] ?? threatType.toUpperCase(),
    badgeClass: SEVERITY_STYLE_MAP[severity],
  };
}
