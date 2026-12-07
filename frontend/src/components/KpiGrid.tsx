import { useEffect, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent } from "motion/react";
import {
  AlertOctagon,
  CheckCircle2,
  Database,
  Gauge,
  Layers,
  ShieldBan,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { AuditResponse } from "@/types/audit";

interface KpiGridProps {
  audit: AuditResponse;
}

export function KpiGrid({ audit }: KpiGridProps) {
  const purityMotion = useMotionValue(0);
  const [displayPurity, setDisplayPurity] = useState(0);

  useMotionValueEvent(purityMotion, "change", (latest) => {
    setDisplayPurity(latest);
  });

  useEffect(() => {
    purityMotion.set(0);
    const controls = animate(purityMotion, audit.purity_index, {
      duration: 0.75,
      ease: "easeOut",
    });
    return () => controls.stop();
  }, [audit.purity_index, audit.sha256_original, purityMotion]);

  const purityColor =
    audit.purity_index >= 90
      ? "text-[#10b981]"
      : audit.purity_index >= 65
        ? "text-[#f59e0b]"
        : "text-[#ef4444]";

  const purityBarColor =
    audit.purity_index >= 90
      ? "[&_[data-slot=progress-indicator]]:bg-[#10b981]"
      : audit.purity_index >= 65
        ? "[&_[data-slot=progress-indicator]]:bg-[#f59e0b]"
        : "[&_[data-slot=progress-indicator]]:bg-[#ef4444]";

  const quarantinedPct =
    audit.total_rows > 0 ? ((audit.quarantined_rows / audit.total_rows) * 100).toFixed(1) : "0.0";

  const animKey = `${audit.dataset_name}-${audit.sha256_original}`;

  return (
    <section className="flex flex-col gap-4" aria-label="Indicadores clave de auditoría">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <motion.div
          key={`${animKey}-kpi-0`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.0, ease: "easeOut" }}
        >
          <Card className="h-full border border-border bg-card ring-0">
            <CardHeader className="pb-1">
              <CardDescription className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Índice de Pureza</span>
                <Gauge className="size-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className={cn("font-mono text-3xl font-semibold tabular-nums", purityColor)}>
                {displayPurity.toFixed(1)}%
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Progress value={displayPurity} className={cn("h-2 bg-muted", purityBarColor)} />
            </CardContent>
            <CardFooter className="border-t border-border/70 bg-transparent py-2.5 text-xs text-muted-foreground">
              <span className="font-mono tabular-nums">
                {audit.clean_rows} registros sanos tras purificación
              </span>
            </CardFooter>
          </Card>
        </motion.div>

        <motion.div
          key={`${animKey}-kpi-1`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05, ease: "easeOut" }}
        >
          <Card className="h-full border border-border bg-card ring-0">
            <CardHeader className="pb-1">
              <CardDescription className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Total Registros</span>
                <Database className="size-4 text-muted-foreground" aria-hidden="true" />
              </CardDescription>
              <CardTitle className="font-mono text-3xl font-semibold text-foreground tabular-nums">
                {audit.total_rows.toLocaleString("es-ES")}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              <span className="font-mono tabular-nums">{audit.total_columns}</span> columnas analizadas en{" "}
              <span className="font-mono">{audit.file_format}</span>
            </CardContent>
            <CardFooter className="border-t border-border/70 bg-transparent py-2.5 text-xs text-muted-foreground">
              <span className="truncate font-mono">{audit.dataset_name}</span>
            </CardFooter>
          </Card>
        </motion.div>

        <motion.div
          key={`${animKey}-kpi-2`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.1, ease: "easeOut" }}
        >
          <Card className="h-full border border-border bg-card ring-0">
            <CardHeader className="pb-1">
              <CardDescription className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Filas en Cuarentena</span>
                <ShieldBan
                  className={cn(
                    "size-4",
                    audit.quarantined_rows > 0 ? "text-[#ef4444]" : "text-[#10b981]"
                  )}
                  aria-hidden="true"
                />
              </CardDescription>
              <CardTitle
                className={cn(
                  "font-mono text-3xl font-semibold tabular-nums",
                  audit.quarantined_rows > 0 ? "text-[#ef4444]" : "text-[#10b981]"
                )}
              >
                {audit.quarantined_rows.toLocaleString("es-ES")}
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              <span className="font-mono tabular-nums">{quarantinedPct}%</span> del dataset aislado antes del
              entrenamiento
            </CardContent>
            <CardFooter className="border-t border-border/70 bg-transparent py-2.5 font-mono text-[11px] text-muted-foreground tabular-nums">
              {audit.purification_summary.duplicates_removed} dup ·{" "}
              {audit.purification_summary.corrupt_rows_removed} corrupt ·{" "}
              {audit.purification_summary.poisoned_rows_removed} enven
            </CardFooter>
          </Card>
        </motion.div>

        <motion.div
          key={`${animKey}-kpi-3`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.15, ease: "easeOut" }}
        >
          <Card className="h-full border border-border bg-card ring-0">
            <CardHeader className="pb-1">
              <CardDescription className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Anomalías Detectadas</span>
                <AlertOctagon
                  className={cn(
                    "size-4",
                    audit.severity_counts.critical > 0
                      ? "text-[#ef4444]"
                      : audit.total_anomalies > 0
                        ? "text-[#f59e0b]"
                        : "text-[#10b981]"
                  )}
                  aria-hidden="true"
                />
              </CardDescription>
              <CardTitle className="font-mono text-3xl font-semibold text-foreground tabular-nums">
                {audit.total_anomalies.toLocaleString("es-ES")}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className="border-[#ef4444]/40 bg-[#ef4444]/10 font-mono text-[11px] text-[#ef4444] tabular-nums"
              >
                {audit.severity_counts.critical} Críticas
              </Badge>
              <Badge
                variant="outline"
                className="border-[#f59e0b]/40 bg-[#f59e0b]/10 font-mono text-[11px] text-[#f59e0b] tabular-nums"
              >
                {audit.severity_counts.high + audit.severity_counts.medium} Alt/Med
              </Badge>
              <Badge variant="outline" className="border-border font-mono text-[11px] text-muted-foreground tabular-nums">
                {audit.severity_counts.low} Bajas
              </Badge>
            </CardContent>
            <CardFooter className="border-t border-border/70 bg-transparent py-2.5 text-xs text-muted-foreground">
              <span>Auditoría multietapa en 4 capas</span>
            </CardFooter>
          </Card>
        </motion.div>
      </div>

      {/* 4-Layer Telemetry Bar */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {audit.layer_metrics.map((layer) => {
          const badgeStyle =
            layer.status === "clean"
              ? "border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]"
              : layer.status === "warning"
                ? "border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#f59e0b]"
                : "border-[#ef4444]/40 bg-[#ef4444]/10 text-[#ef4444]";

          return (
            <Tooltip key={layer.layer}>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate text-xs font-medium text-foreground">{layer.name}</span>
                  </div>
                  <Badge variant="outline" className={cn("shrink-0 font-mono text-[11px] tabular-nums", badgeStyle)}>
                    {layer.findings_count === 0 ? (
                      <>
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        <span>Limpia</span>
                      </>
                    ) : (
                      <span>
                        {layer.layer === 4 ? `${layer.findings_count} aisladas` : `${layer.findings_count} hallazgos`}
                      </span>
                    )}
                  </Badge>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {layer.layer === 4
                  ? `${layer.findings_count} filas puestas en cuarentena (${layer.critical_count} por envenenamiento).`
                  : `${layer.findings_count} hallazgos totales (${layer.critical_count} críticos) en ${layer.name}.`}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </section>
  );
}
