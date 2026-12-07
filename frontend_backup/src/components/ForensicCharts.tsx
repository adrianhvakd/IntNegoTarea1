import { useMemo } from "react";
import Plotly from "plotly.js-dist-min";
import createPlotlyComponent from "react-plotly.js/factory";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ColumnHealth, PcaPoint } from "@/types/audit";

const Plot = createPlotlyComponent(Plotly);

interface ForensicChartsProps {
  pcaPoints: PcaPoint[];
  pcaVarianceRatio: number[];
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
  pcaVarianceRatio,
  columnHealth,
}: ForensicChartsProps) {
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

  return (
    <section
      className="grid grid-cols-1 gap-4 xl:grid-cols-12"
      aria-label="Visualizaciones interactivas de análisis forense"
    >
      {/* Left: PCA 2D Scatter (Isolation Forest) */}
      <Card className="border border-border bg-card ring-0 xl:col-span-7">
        <CardHeader className="border-b border-border pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-semibold text-foreground">
                Proyección PCA 2D · Isolation Forest
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Detección multivariada de registros que rompen la distribución conjunta (Label Flipping y outliers)
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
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

        <CardContent className="pt-3">
          {pcaPoints.length === 0 ? (
            <div className="flex h-[360px] items-center justify-center text-xs text-muted-foreground">
              Sin suficientes dimensiones numéricas para proyección PCA 2D.
            </div>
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
