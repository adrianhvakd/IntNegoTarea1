import { useEffect, useState } from "react";
import { AlertCircle, Cpu, Layers, Lock, ShieldCheck, Terminal } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataSpace3D } from "@/components/DataSpace3D";
import { ForensicCharts } from "@/components/ForensicCharts";
import { ForensicLogTable } from "@/components/ForensicLogTable";
import { ForensicScanBanner } from "@/components/ForensicScanBanner";
import { KpiGrid } from "@/components/KpiGrid";
import { TopControlBar } from "@/components/TopControlBar";
import { UploadDropzone } from "@/components/UploadDropzone";
import { VerdictBanner } from "@/components/VerdictBanner";
import { auditFile, checkHealth, runDemo } from "@/lib/api";
import type { AuditResponse, DemoMode } from "@/types/audit";

const ARCHITECTURE_LAYERS = [
  {
    title: "Capa 1 · Integridad Estructural",
    detail: "Detección de filas duplicadas exactas, valores nulos explícitos/vacíos y texto contaminando columnas numéricas.",
    icon: Layers,
  },
  {
    title: "Capa 2 · Envenenamiento Estadístico y ML",
    detail: "Cercos IQR / Z-Score univariados junto a IsolationForest + proyección PCA 2D/3D para atrapar Label Flipping sigiloso.",
    icon: Cpu,
  },
  {
    title: "Capa 3 · Coherencia Lógica y Semántica",
    detail: "Espacios fantasma, inconsistencias de capitalización, varianza cero, desbalanceo severo y escáner de Prompt Injection.",
    icon: Terminal,
  },
  {
    title: "Capa 4 · Cuarentena y Purificación",
    detail: "Aislamiento de registros nocivos, normalización de cadenas y exportación inmediata de CSV listo para entrenar.",
    icon: Lock,
  },
];

function waitMinScanDuration(startedAt: number, minMs = 880): Promise<void> {
  const elapsed = Date.now() - startedAt;
  if (elapsed >= minMs) return Promise.resolve();
  return new Promise((resolve) => window.setTimeout(resolve, minMs - elapsed));
}

export function App() {
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [activeDemo, setActiveDemo] = useState<DemoMode | null>(null);
  const [loadingMode, setLoadingMode] = useState<DemoMode | "upload" | null>(null);
  const [scanLabel, setScanLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    checkHealth()
      .then((res) => {
        if (!active) return;
        setBackendOnline(res.status === "online");
      })
      .catch(() => {
        if (!active) return;
        setBackendOnline(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectDemo = async (mode: DemoMode) => {
    setError(null);
    setLoadingMode(mode);
    setScanLabel(
      mode === "healthy"
        ? "Dataset Control Sano"
        : mode === "corrupt"
          ? "Dataset Corrupto Estructural"
          : "Dataset Envenenado Adversarial"
    );
    const startedAt = Date.now();
    try {
      const result = await runDemo(mode);
      await waitMinScanDuration(startedAt);
      setAudit(result);
      setActiveDemo(mode);
      setBackendOnline(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo ejecutar la auditoría de demostración.");
    } finally {
      setLoadingMode(null);
    }
  };

  const handleUploadFile = async (file: File) => {
    setError(null);
    setLoadingMode("upload");
    setScanLabel(file.name);
    const startedAt = Date.now();
    try {
      const result = await auditFile(file);
      await waitMinScanDuration(startedAt);
      setAudit(result);
      setActiveDemo(null);
      setBackendOnline(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo procesar el archivo seleccionado.");
    } finally {
      setLoadingMode(null);
    }
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-background text-foreground">
        <TopControlBar
          activeDemo={activeDemo}
          activeFilename={audit?.dataset_name}
          loadingMode={loadingMode}
          backendOnline={backendOnline}
          onSelectDemo={handleSelectDemo}
          onFileSelected={handleUploadFile}
        />

        <main className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-6 sm:px-6">
          {error && (
            <Alert variant="destructive" className="border-[#ef4444]/50 bg-[#ef4444]/10 text-[#fecaca]">
              <AlertCircle className="size-4 text-[#ef4444]" aria-hidden="true" />
              <AlertTitle className="text-sm font-semibold text-[#fafafa]">
                Error durante la inspección forense
              </AlertTitle>
              <AlertDescription className="text-xs text-[#fecaca]">
                {error}. Verifica que el servidor FastAPI esté activo en{" "}
                <span className="font-mono">http://localhost:8000</span>.
              </AlertDescription>
            </Alert>
          )}

          <ForensicScanBanner visible={loadingMode !== null} label={scanLabel} />

          <UploadDropzone
            isUploading={loadingMode === "upload"}
            compact={audit !== null}
            activeFilename={audit?.dataset_name}
            onFileSelected={handleUploadFile}
          />

          {audit ? (
            <div className="flex flex-col gap-5">
              <VerdictBanner audit={audit} />
              <KpiGrid audit={audit} />
              <ForensicCharts
                pcaPoints={audit.pca_points}
                pca3d={audit.pca_3d}
                pcaVarianceRatio={audit.pca_variance_ratio}
                mlSkippedReason={audit.ml_skipped_reason}
                columnHealth={audit.column_health}
              />
              <ForensicLogTable findings={audit.findings} severityCounts={audit.severity_counts} />
            </div>
          ) : (
            <section
              className="grid grid-cols-1 gap-5 xl:grid-cols-12"
              aria-label="Núcleo 3D y arquitectura del motor de auditoría"
            >
              <div className="xl:col-span-5">
                <DataSpace3D mode="idle" heightClass="h-[340px]" />
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 xl:col-span-7">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-base font-semibold tracking-tight text-foreground">
                      Pipeline Forense de 4 Capas Pre-Entrenamiento
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Sube un dataset propio o ejecuta una demo para proyectar su geometría en el espacio 3D y auditar amenazas.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loadingMode !== null}
                    onClick={() => handleSelectDemo("poisoned")}
                    className="shrink-0 cursor-pointer border-[#ef4444]/50 bg-[#ef4444]/10 text-xs font-medium text-[#ef4444] hover:bg-[#ef4444]/20"
                  >
                    <ShieldCheck data-icon="inline-start" />
                    <span>Probar Ataque Adversarial en Vivo</span>
                  </Button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ARCHITECTURE_LAYERS.map((layer) => {
                    const Icon = layer.icon;
                    return (
                      <div
                        key={layer.title}
                        className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground">
                          <Icon className="size-4" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <h3 className="text-xs font-semibold text-foreground">{layer.title}</h3>
                          <p className="text-[11px] leading-relaxed text-muted-foreground">{layer.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </TooltipProvider>
  );
}

export default App;
