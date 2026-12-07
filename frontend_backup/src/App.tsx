import { useEffect, useState } from "react";
import { AlertCircle, Cpu, Layers, Lock, ShieldCheck, Terminal } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ForensicCharts } from "@/components/ForensicCharts";
import { ForensicLogTable } from "@/components/ForensicLogTable";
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
    detail: "Cercos IQR / Z-Score univariados junto a IsolationForest + proyección PCA 2D para atrapar Label Flipping sigiloso.",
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

export function App() {
  const [audit, setAudit] = useState<AuditResponse | null>(null);
  const [activeDemo, setActiveDemo] = useState<DemoMode | null>(null);
  const [loadingMode, setLoadingMode] = useState<DemoMode | "upload" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [engineVersion, setEngineVersion] = useState("");

  useEffect(() => {
    let active = true;
    checkHealth()
      .then((res) => {
        if (!active) return;
        setBackendOnline(res.status === "online");
        setEngineVersion(res.engine);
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
    try {
      const result = await runDemo(mode);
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
    try {
      const result = await auditFile(file);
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
          loadingMode={loadingMode}
          backendOnline={backendOnline}
          engineVersion={engineVersion}
          onSelectDemo={handleSelectDemo}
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
                pcaVarianceRatio={audit.pca_variance_ratio}
                columnHealth={audit.column_health}
              />
              <ForensicLogTable findings={audit.findings} severityCounts={audit.severity_counts} />
            </div>
          ) : (
            <section
              className="rounded-xl border border-border bg-card p-6"
              aria-label="Arquitectura del motor de auditoría"
            >
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-base font-semibold tracking-tight text-foreground">
                      Pipeline Forense de 4 Capas Pre-Entrenamiento
                    </h2>
                    <p className="max-w-2xl text-sm text-muted-foreground">
                      Sube un dataset propio o lanza cualquiera de los 3 escenarios de demostración en vivo para
                      inspeccionar pureza, geometría PCA y bitácora de amenazas calculadas en tiempo real por Python.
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

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {ARCHITECTURE_LAYERS.map((layer) => {
                    const Icon = layer.icon;
                    return (
                      <div
                        key={layer.title}
                        className="flex items-start gap-3 rounded-lg border border-border bg-background p-4"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground">
                          <Icon className="size-4" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <h3 className="text-sm font-medium text-foreground">{layer.title}</h3>
                          <p className="text-xs leading-relaxed text-muted-foreground">{layer.detail}</p>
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
