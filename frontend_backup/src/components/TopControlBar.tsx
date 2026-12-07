import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DemoMode } from "@/types/audit";

interface TopControlBarProps {
  activeDemo: DemoMode | null;
  loadingMode: DemoMode | "upload" | null;
  backendOnline: boolean | null;
  engineVersion: string;
  onSelectDemo: (mode: DemoMode) => void;
}

const DEMO_ACTIONS: {
  mode: DemoMode;
  label: string;
  description: string;
  icon: typeof CheckCircle2;
  activeClass: string;
}[] = [
  {
    mode: "healthy",
    label: "Cargar Dataset Sano (Control)",
    description: "220 registros limpios con correlaciones coherentes (pureza ~98–100%).",
    icon: CheckCircle2,
    activeClass: "border-[#10b981]/70 bg-[#10b981]/10 text-[#10b981]",
  },
  {
    mode: "corrupt",
    label: "Cargar Dataset Corrupto (Errores Estructurales)",
    description: "Duplicados exactos, nulos, tipos mezclados, espacios fantasma y varianza cero.",
    icon: AlertTriangle,
    activeClass: "border-[#f59e0b]/70 bg-[#f59e0b]/10 text-[#f59e0b]",
  },
  {
    mode: "poisoned",
    label: "Cargar Dataset Envenenado (Ataque Adversarial)",
    description: "Outliers extremos, Label Flipping atrapado por IsolationForest y Prompt Injection.",
    icon: ShieldAlert,
    activeClass: "border-[#ef4444]/70 bg-[#ef4444]/10 text-[#ef4444]",
  },
];

export function TopControlBar({
  activeDemo,
  loadingMode,
  backendOnline,
  engineVersion,
  onSelectDemo,
}: TopControlBarProps) {
  const isBusy = loadingMode !== null;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-[#10b981]">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2.5">
                <h1 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                  DataShield AI
                </h1>
                <Badge
                  variant="outline"
                  className={cn(
                    "font-mono text-[11px] tabular-nums",
                    backendOnline === true && "border-[#10b981]/40 text-[#10b981]",
                    backendOnline === false && "border-[#ef4444]/40 text-[#ef4444]",
                    backendOnline === null && "border-border text-muted-foreground"
                  )}
                >
                  <Activity className="size-3" aria-hidden="true" />
                  {backendOnline === true
                    ? engineVersion || "Motor Activo"
                    : backendOnline === false
                      ? "Backend Offline"
                      : "Conectando..."}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Inspector Forense de Pureza y Antienvenenamiento de Datos para ML
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {DEMO_ACTIONS.map((item) => {
            const Icon = item.icon;
            const isLoadingThis = loadingMode === item.mode;
            const isActive = activeDemo === item.mode;

            return (
              <Tooltip key={item.mode}>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBusy}
                    onClick={() => onSelectDemo(item.mode)}
                    className={cn(
                      "h-8 cursor-pointer border-border bg-card text-xs font-medium text-foreground transition-colors hover:bg-accent",
                      isActive && item.activeClass
                    )}
                  >
                    {isLoadingThis ? (
                      <Loader2 className="animate-spin" data-icon="inline-start" />
                    ) : (
                      <Icon data-icon="inline-start" />
                    )}
                    <span>{item.label}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-xs text-xs">
                  {item.description}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>
    </header>
  );
}
