import { useCallback, useMemo, useState } from "react";
import Plotly from "plotly.js-dist-min";
import createPlotlyComponent from "react-plotly.js/factory";
import { Box, Info, ScatterChart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataSpace3D } from "@/components/DataSpace3D";
import type { ColumnHealth, Pca3DData, PcaPoint } from "@/types/audit";

const Plot = createPlotlyComponent(Plotly);

interface ForensicChartsProps {
  pcaPoints: PcaPoint[];
  pca3d: Pca3DData;
  pcaVarianceRatio: number[];
  mlSkippedReason?: string | null;
  columnHealth: ColumnHealth[];
}

function buildHoverText(pt: PcaPoint): string {
  const previewEntries = Object.entries(pt.preview)
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${v}`)
    .join("<br>");

  return [
    `<b>Fila #${pt.row_index}</b> · <b>${pt.status}</b>`,
    `Score IsolationForest: ${pt.anomaly_score.toFixed(4)}`,
    `Diagnóstico: ${pt.reason}`,
    previewEntries ? `<br>${previewEntries}` : "",
  ]
    .filter(Boolean)
    .join("<br>");
}

export function ForensicCharts({
  pcaPoints,
  pca3d,
  pcaVarianceRatio,
  mlSkippedReason,
  columnHealth,
}: ForensicChartsProps) {
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const handleWebGLError = useCallback(() => {
    setWebglUnavailable(true);
    setViewMode("2d");
  }, []);

  const { purePoints, poisonedPoints } = useMemo(() => {
    const pure: PcaPoint[] = [];
    const poisoned: PcaPoint[] = [];
    for (const pt of pcaPoints) {
      if (pt.status === "Envenenado") poisoned.push(pt);
      else pure.push(pt);
    }
    return { purePoints: pure, poisonedPoints: poisoned };
  }, [pcaPoints]);

  const sortedColumns = useMemo(() => {
    return [...columnHealth].sort((a, b) => a.health_score - b.health_score);
  }, [columnHealth]);

  const pc1Pct = pcaVarianceRatio[0] ?? 0;
  const pc2Pct = pcaVarianceRatio[1] ?? 0;
  const hasPca = pcaPoints.length > 0 && pca3d.x.length > 0;
  const effectiveView = !hasPca || webglUnavailable ? "2d" : viewMode;

  return (
    <section
      className="grid grid-cols-1 gap-4 xl:grid-cols-12"
      aria-label="Visualizaciones interactivas de análisis forense"
    >
      {/* Left: Dual 3D Three.js / 2D Plotly PCA */}
      <Card className="border border-border bg-card ring-0 xl:col-span-7">
        <CardHeader className="border-b border-border pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-semibold text-foreground">
                Espacio Vectorial PCA · Isolation Forest
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Proyección de registros puros vs amenazas detectadas (Label Flipping, outliers y corrupción)
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasPca && (
                <Tabs
                  value={effectiveView}
                  onValueChange={(v) => setViewMode(v as "3d" | "2d")}
                >
                  <TabsList className="h-7 border border-border bg-background">
                    <TabsTrigger
                      value="3d"
                      disabled={webglUnavailable}
                      className="cursor-pointer gap-1 px-2 text-[11px]"
                    >
                      <Box className="size-3" />
                      <span>3D Espacial</span>
                    </TabsTrigger>
                    <TabsTrigger value="2d" className="cursor-pointer gap-1 px-2 text-[11px]">
                      <ScatterChart className="size-3" />
                      <span>2D PCA</span>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              )}

              <Badge
                variant="outline"
                className="border-[#10b981]/40 bg-[#10b981]/10 font-mono text-[11px] text-[#10b981] tabular-nums"
              >
                Puros: {purePoints.length}
              </Badge>
              <Badge
                variant="outline"
                className="border-[#ef4444]/40 bg-[#ef4444]/10 font-mono text-[11px] text-[#ef4444] tabular-nums"
              >
                Envenenados: {poisonedPoints.length}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-2.5 pt-3">
          {mlSkippedReason && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0 text-[#f59e0b]" aria-hidden="true" />
              <span>{mlSkippedReason}</span>
            </div>
          )}

          {!hasPca ? (
            <div className="flex h-[340px] flex-col items-center justify-center gap-2 rounded-lg border border-border bg-[#09090b] px-4 text-center">
              <ScatterChart className="size-7 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                Proyección PCA no disponible para este esquema
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Se requieren al menos 2 columnas numéricas con varianza para generar el mapa vectorial 2D/3D.
                La inspección estructural, de nulos y de Prompt Injection se ejecutó normalmente.
              </p>
            </div>
          ) : effectiveView === "3d" ? (
            <DataSpace3D
              mode="audit"
              pca3d={pca3d}
              onWebGLError={handleWebGLError}
              heightClass="h-[370px]"
            />
          ) : (
            <div className="h-[370px] w-full">
              <Plot
                data={[
                  {
                    type: "scatter",
                    mode: "markers",
                    name: "Registro Puro",
                    x: purePoints.map((p) => p.x),
                    y: purePoints.map((p) => p.y),
                    text: purePoints.map(buildHoverText),
                    hovertemplate: "%{text}<extra></extra>",
                    marker: {
                      symbol: "circle",
                      size: 8,
                      color: "rgba(16, 185, 129, 0.78)",
                      line: { color: "#10b981", width: 1 },
                    },
                  },
                  {
                    type: "scatter",
                    mode: "markers",
                    name: "Envenenado (ML)",
                    x: poisonedPoints.map((p) => p.x),
                    y: poisonedPoints.map((p) => p.y),
                    text: poisonedPoints.map(buildHoverText),
                    hovertemplate: "%{text}<extra></extra>",
                    marker: {
                      symbol: "x",
                      size: 11,
                      color: "#ef4444",
                      line: { color: "#fca5a5", width: 1.2 },
                    },
                  },
                ]}
                layout={{
                  autosize: true,
                  paper_bgcolor: "rgba(0,0,0,0)",
                  plot_bgcolor: "#09090b",
                  margin: { t: 18, r: 16, b: 48, l: 52 },
                  hovermode: "closest",
                  font: {
                    family: "Inter, system-ui, sans-serif",
                    color: "#a1a1aa",
                    size: 11,
                  },
                  legend: {
                    orientation: "h",
                    x: 0,
                    y: 1.1,
                    bgcolor: "rgba(0,0,0,0)",
                    font: { color: "#e4e4e7", size: 11 },
                  },
                  xaxis: {
                    title: {
                      text: `Componente Principal 1 (${pc1Pct.toFixed(1)}% var.)`,
                      font: { size: 11, color: "#a1a1aa" },
                    },
                    gridcolor: "#27272a",
                    zerolinecolor: "#3f3f46",
                    tickfont: { family: "JetBrains Mono, monospace", size: 10 },
                  },
                  yaxis: {
                    title: {
                      text: `Componente Principal 2 (${pc2Pct.toFixed(1)}% var.)`,
                      font: { size: 11, color: "#a1a1aa" },
                    },
                    gridcolor: "#27272a",
                    zerolinecolor: "#3f3f46",
                    tickfont: { family: "JetBrains Mono, monospace", size: 10 },
                  },
                  hoverlabel: {
                    bgcolor: "#121215",
                    bordercolor: "#27272a",
                    font: { family: "JetBrains Mono, monospace", size: 11, color: "#fafafa" },
                  },
                }}
                config={{
                  displaylogo: false,
                  responsive: true,
                  modeBarButtonsToRemove: ["select2d", "lasso2d", "autoScale2d"],
                }}
                useResizeHandler
                className="size-full"
                style={{ width: "100%", height: "100%" }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Right: Per-Column Health Bar Chart */}
      <Card className="border border-border bg-card ring-0 xl:col-span-5">
        <CardHeader className="border-b border-border pb-3">
          <div className="flex flex-col gap-0.5">
            <CardTitle className="text-base font-semibold text-foreground">
              Salud Forense por Columna
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Puntuación de integridad por atributo considerando nulos, contaminación de tipo, outliers y semántica
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="pt-3">
          <div className="h-[370px] w-full">
            <Plot
              data={[
                {
                  type: "bar",
                  orientation: "h",
                  y: sortedColumns.map((c) => c.column),
                  x: sortedColumns.map((c) => c.health_score),
                  text: sortedColumns.map((c) => `${c.health_score.toFixed(1)}%`),
                  textposition: "auto",
                  textfont: {
                    family: "JetBrains Mono, monospace",
                    size: 10,
                    color: "#fafafa",
                  },
                  hovertext: sortedColumns.map(
                    (c) =>
                      `<b>${c.column}</b> (${c.inferred_type})<br>` +
                      `Salud: <b>${c.health_score.toFixed(1)}%</b><br>` +
                      `Nulos: ${c.null_count} · Contaminación tipo: ${c.contamination_count}<br>` +
                      `Outliers: ${c.outlier_count} · Semántica: ${c.semantic_issue_count}`
                  ),
                  hovertemplate: "%{hovertext}<extra></extra>",
                  marker: {
                    color: sortedColumns.map((c) =>
                      c.health_score >= 90 ? "#10b981" : c.health_score >= 70 ? "#f59e0b" : "#ef4444"
                    ),
                    line: { width: 0 },
                  },
                },
              ]}
              layout={{
                autosize: true,
                paper_bgcolor: "rgba(0,0,0,0)",
                plot_bgcolor: "#09090b",
                margin: { t: 12, r: 22, b: 44, l: 138 },
                font: {
                  family: "Inter, system-ui, sans-serif",
                  color: "#a1a1aa",
                  size: 11,
                },
                xaxis: {
                  range: [0, 105],
                  title: { text: "Salud (%)", font: { size: 11, color: "#a1a1aa" } },
                  gridcolor: "#27272a",
                  zerolinecolor: "#3f3f46",
                  tickfont: { family: "JetBrains Mono, monospace", size: 10 },
                },
                yaxis: {
                  automargin: true,
                  tickfont: { family: "JetBrains Mono, monospace", size: 11, color: "#e4e4e7" },
                },
                hoverlabel: {
                  bgcolor: "#121215",
                  bordercolor: "#27272a",
                  font: { family: "JetBrains Mono, monospace", size: 11, color: "#fafafa" },
                },
              }}
              config={{
                displaylogo: false,
                responsive: true,
                displayModeBar: false,
              }}
              useResizeHandler
              className="size-full"
              style={{ width: "100%", height: "100%" }}
            />
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
