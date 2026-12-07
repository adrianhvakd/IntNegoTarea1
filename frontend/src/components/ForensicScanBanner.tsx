import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Cpu, Loader2, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface ForensicScanBannerProps {
  visible: boolean;
  label: string;
}

const SCAN_STAGES = [
  "1. Integridad Estructural",
  "2. Outliers Estadísticos",
  "3. Isolation Forest ML",
  "4. Coherencia Semántica",
];

export function ForensicScanBanner({ visible, label }: ForensicScanBannerProps) {
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    if (!visible) return;
    const timers = [
      window.setTimeout(() => setActiveStage(0), 0),
      window.setTimeout(() => setActiveStage(1), 220),
      window.setTimeout(() => setActiveStage(2), 450),
      window.setTimeout(() => setActiveStage(3), 680),
    ];
    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.section
          key="forensic-scan-banner"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          aria-live="polite"
          className="relative overflow-hidden rounded-xl border border-[#10b981]/40 bg-[#121215] p-4"
        >
          {/* Subtle emerald scan line */}
          <motion.div
            aria-hidden="true"
            initial={{ x: "-100%" }}
            animate={{ x: "200%" }}
            transition={{ duration: 1.15, repeat: Infinity, ease: "linear" }}
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#10b981]/15 to-transparent"
          />

          <div className="relative flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex size-7 items-center justify-center rounded-md border border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]">
                  <Shield className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-foreground">
                    Escaneo Forense en Curso
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Objetivo: {label}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#10b981]">
                <Cpu className="size-3.5" aria-hidden="true" />
                Motor Python Activo
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {SCAN_STAGES.map((stage, idx) => {
                const isDone = idx < activeStage;
                const isCurrent = idx === activeStage;

                return (
                  <div
                    key={stage}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2 font-mono text-xs transition-colors",
                      isDone && "border-[#10b981]/45 bg-[#10b981]/10 text-[#10b981]",
                      isCurrent && "border-[#10b981]/70 bg-background text-foreground",
                      !isDone && !isCurrent && "border-border bg-background/60 text-muted-foreground"
                    )}
                  >
                    {isDone ? (
                      <CheckCircle2 className="size-3.5 shrink-0 text-[#10b981]" aria-hidden="true" />
                    ) : isCurrent ? (
                      <Loader2 className="size-3.5 shrink-0 animate-spin text-[#10b981]" aria-hidden="true" />
                    ) : (
                      <span className="size-2 shrink-0 rounded-full bg-border" />
                    )}
                    <span className="truncate">{stage}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
