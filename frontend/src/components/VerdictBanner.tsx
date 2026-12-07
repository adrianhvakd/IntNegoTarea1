import {
  AlertTriangle,
  Download,
  FileCheck2,
  Fingerprint,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getDownloadCleanUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { AuditResponse, VerdictStatus } from "@/types/audit";

interface VerdictBannerProps {
  audit: AuditResponse;
}

const VERDICT_CONFIG: Record<
  VerdictStatus,
  {
    icon: typeof ShieldCheck;
    containerClass: string;
    iconClass: string;
    badgeClass: string;
    buttonClass: string;
  }
> = {
  safe: {
    icon: ShieldCheck,
    containerClass: "border-[#10b981]/50 bg-[#10b981]/[0.06]",
    iconClass: "text-[#10b981]",
    badgeClass: "border-[#10b981]/50 bg-[#10b981]/15 text-[#10b981]",
    buttonClass: "bg-[#10b981] text-[#042f2e] hover:bg-[#10b981]/90 font-semibold",
  },
  warning: {
    icon: AlertTriangle,
    containerClass: "border-[#f59e0b]/50 bg-[#f59e0b]/[0.06]",
    iconClass: "text-[#f59e0b]",
    badgeClass: "border-[#f59e0b]/50 bg-[#f59e0b]/15 text-[#f59e0b]",
    buttonClass: "bg-[#f59e0b] text-[#1c1917] hover:bg-[#f59e0b]/90 font-semibold",
  },
  critical: {
    icon: ShieldAlert,
    containerClass: "border-[#ef4444]/55 bg-[#ef4444]/[0.07]",
    iconClass: "text-[#ef4444]",
    badgeClass: "border-[#ef4444]/50 bg-[#ef4444]/15 text-[#ef4444]",
    buttonClass: "bg-[#ef4444] text-white hover:bg-[#ef4444]/90 font-semibold",
  },
};

export function VerdictBanner({ audit }: VerdictBannerProps) {
  const cfg = VERDICT_CONFIG[audit.verdict_status];
  const Icon = cfg.icon;

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = `${getDownloadCleanUrl()}?t=${Date.now()}`;
    link.download = `${audit.dataset_name.replace(/\.(csv|xlsx|xls|json)$/i, "")}_purificado.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Alert className={cn("rounded-xl border p-5", cfg.containerClass)}>
      <Icon className={cn("size-5", cfg.iconClass)} aria-hidden="true" />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <AlertTitle className="text-lg font-semibold tracking-tight text-foreground">
              {audit.verdict_label}
            </AlertTitle>
            <Badge variant="outline" className={cn("font-mono text-xs tabular-nums", cfg.badgeClass)}>
              PUREZA {audit.purity_index.toFixed(1)}%
            </Badge>
            <Badge variant="outline" className="border-border bg-card font-mono text-xs text-muted-foreground">
              {audit.file_format}
            </Badge>
          </div>

          <AlertDescription className="max-w-3xl text-sm text-foreground/85">
            {audit.verdict_summary}
          </AlertDescription>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <FileCheck2 className="size-3.5 text-[#10b981]" aria-hidden="true" />
              {audit.clean_rows} de {audit.total_rows} filas aprobadas para entrenamiento
            </span>

            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex cursor-help items-center gap-1.5 font-mono">
                  <Fingerprint className="size-3.5" aria-hidden="true" />
                  SHA-256: {audit.sha256_original.slice(0, 12)}…
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-md font-mono text-[11px]">
                <div className="flex flex-col gap-1">
                  <span>Original: {audit.sha256_original}</span>
                  <span>Purificado: {audit.sha256_clean}</span>
                </div>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:items-end">
          <Button
            type="button"
            size="lg"
            disabled={!audit.purification_summary.download_ready || audit.clean_rows === 0}
            onClick={handleDownload}
            className={cn("h-10 cursor-pointer px-4 shadow-none", cfg.buttonClass)}
          >
            <Download data-icon="inline-start" />
            <span>Descargar Dataset Purificado (.CSV)</span>
          </Button>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {audit.purification_summary.strings_normalized} textos normalizados ·{" "}
            {audit.purification_summary.quarantined_rows} filas aisladas
          </span>
        </div>
      </div>
    </Alert>
  );
}
