import { useRef } from "react";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DemoMode } from "@/types/audit";

interface TopControlBarProps {
  activeDemo: DemoMode | null;
  activeFilename?: string;
  loadingMode: DemoMode | "upload" | null;
  backendOnline: boolean | null;
  onSelectDemo: (mode: DemoMode) => void;
  onFileSelected: (file: File) => void;
}

const DEMO_OPTIONS: { mode: DemoMode; label: string }[] = [
  { mode: "healthy", label: "Sano" },
  { mode: "corrupt", label: "Corrupto" },
  { mode: "poisoned", label: "Envenenado" },
];

export function TopControlBar({
  activeDemo,
  activeFilename,
  loadingMode,
  backendOnline,
  onSelectDemo,
  onFileSelected,
}: TopControlBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isBusy = loadingMode !== null;

  const statusLabel =
    backendOnline === true
      ? "Motor Python en línea"
      : backendOnline === false
        ? "Motor Python sin conexión"
        : "Conectando con motor Python";

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-zinc-800/80 bg-[#09090b]/80 backdrop-blur-md">
      <div className="mx-auto grid h-full max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6">
        {/* 1. Left: Status dot (6px) + DataShield + v1.0 */}
        <div className="flex items-center gap-2.5 justify-self-start">
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                role="status"
                aria-label={statusLabel}
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  backendOnline === true && "bg-[#10b981]",
                  backendOnline === false && "bg-[#ef4444]",
                  backendOnline === null && "bg-zinc-600"
                )}
              />
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {statusLabel}
            </TooltipContent>
          </Tooltip>

          <span className="text-sm font-semibold tracking-tight text-zinc-100">
            DataShield
          </span>
          <span className="font-mono text-[11px] text-zinc-500">v1.0</span>
        </div>

        {/* 2. Center: Compact Segmented Control (Sano | Corrupto | Envenenado) */}
        <div
          role="group"
          aria-label="Escenarios de demostración"
          className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-1 justify-self-center"
        >
          {DEMO_OPTIONS.map((opt) => {
            const isActive = activeDemo === opt.mode;
            const isLoadingThis = loadingMode === opt.mode;

            return (
              <button
                key={opt.mode}
                type="button"
                disabled={isBusy}
                aria-pressed={isActive}
                onClick={() => onSelectDemo(opt.mode)}
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#10b981] disabled:pointer-events-none disabled:opacity-50",
                  isActive
                    ? "bg-zinc-800 text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200",
                  isLoadingThis && "text-zinc-200"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* 3. Right: Single clean Upload Dataset / active file button */}
        <div className="flex items-center justify-self-end">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,.json"
            className="sr-only"
            aria-label="Subir dataset para auditoría"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFileSelected(file);
              e.target.value = "";
            }}
          />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => fileInputRef.current?.click()}
                className="h-8 cursor-pointer border-zinc-800 bg-zinc-900/90 px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-800 hover:text-zinc-50"
              >
                {loadingMode === "upload" ? (
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                ) : (
                  <Upload data-icon="inline-start" />
                )}
                <span className={cn("max-w-[160px] truncate", activeFilename && "font-mono text-[11px]")}>
                  {activeFilename ?? "Subir Dataset"}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {activeFilename
                ? `Cargado: ${activeFilename} · Clic para cambiar (.csv, .xlsx, .json)`
                : "Seleccionar archivo .csv, .xlsx o .json"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </header>
  );
}
