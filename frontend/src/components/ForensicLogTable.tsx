import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, FileSearch, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RowInspectorDrawer } from "@/components/RowInspectorDrawer";
import { getFailureTag } from "@/lib/forensicTags";
import { cn } from "@/lib/utils";
import type { Finding, Severity } from "@/types/audit";

interface ForensicLogTableProps {
  findings: Finding[];
  severityCounts: Record<Severity, number>;
}

const PAGE_SIZE = 25;

export function ForensicLogTable({ findings, severityCounts }: ForensicLogTableProps) {
  const [severityFilter, setSeverityFilter] = useState<"all" | Severity>("all");
  const [layerFilter, setLayerFilter] = useState<"all" | 1 | 2 | 3>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      if (severityFilter !== "all" && f.severity !== severityFilter) return false;
      if (layerFilter !== "all" && f.layer !== layerFilter) return false;
      if (!q) return true;
      const { tag } = getFailureTag(f.threat_type, f.severity);
      return (
        String(f.row_index).includes(q) ||
        f.column.toLowerCase().includes(q) ||
        tag.toLowerCase().includes(q) ||
        f.detected_value.toLowerCase().includes(q) ||
        f.diagnosis.toLowerCase().includes(q)
      );
    });
  }, [findings, severityFilter, layerFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleSeverityChange = (val: string) => {
    setSeverityFilter(val as "all" | Severity);
    setPage(1);
  };

  const handleLayerChange = (val: "all" | 1 | 2 | 3) => {
    setLayerFilter(val);
    setPage(1);
  };

  return (
    <>
      <Card className="border border-border bg-card ring-0">
        <CardHeader className="gap-3 border-b border-border pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-0.5">
              <CardTitle className="text-base font-semibold text-foreground">
                Bitácora Forense
              </CardTitle>
              <CardDescription className="font-mono text-xs text-muted-foreground">
                Log de auditoría · clic en cualquier fila para inspeccionar todas sus celdas
              </CardDescription>
            </div>

            <div className="relative w-full lg:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar fila, columna, falla..."
                className="h-8 border-border bg-background pl-8 font-mono text-xs"
                aria-label="Buscar en bitácora forense"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <Tabs value={severityFilter} onValueChange={handleSeverityChange}>
              <TabsList className="h-8 border border-border bg-background">
                <TabsTrigger value="all" className="cursor-pointer px-2.5 font-mono text-xs">
                  Todas ({findings.length})
                </TabsTrigger>
                <TabsTrigger value="critical" className="cursor-pointer px-2.5 font-mono text-xs">
                  Crítico ({severityCounts.critical})
                </TabsTrigger>
                <TabsTrigger value="high" className="cursor-pointer px-2.5 font-mono text-xs">
                  Alto ({severityCounts.high})
                </TabsTrigger>
                <TabsTrigger value="medium" className="cursor-pointer px-2.5 font-mono text-xs">
                  Medio ({severityCounts.medium})
                </TabsTrigger>
                <TabsTrigger value="low" className="cursor-pointer px-2.5 font-mono text-xs">
                  Bajo ({severityCounts.low})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { value: "all", label: "Todas" },
                  { value: 1, label: "Capa 1" },
                  { value: 2, label: "Capa 2" },
                  { value: 3, label: "Capa 3" },
                ] as const
              ).map((opt) => (
                <Button
                  key={String(opt.value)}
                  type="button"
                  size="xs"
                  variant={layerFilter === opt.value ? "default" : "outline"}
                  onClick={() => handleLayerChange(opt.value)}
                  className={cn(
                    "cursor-pointer font-mono text-[11px]",
                    layerFilter !== opt.value && "border-border bg-background text-muted-foreground"
                  )}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {pageRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <FileSearch className="size-8 text-muted-foreground" aria-hidden="true" />
              <p className="font-mono text-sm font-medium text-foreground">
                {findings.length === 0
                  ? "0 anomalías detectadas"
                  : "Sin coincidencias para el filtro activo"}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="pl-4 font-mono text-xs text-muted-foreground">
                    Ubicación
                  </TableHead>
                  <TableHead className="w-40 font-mono text-xs text-muted-foreground">
                    Falla Exacta
                  </TableHead>
                  <TableHead className="w-64 font-mono text-xs text-muted-foreground">
                    Valor Encontrado
                  </TableHead>
                  <TableHead className="font-mono text-xs text-muted-foreground">
                    Regla Violada
                  </TableHead>
                  <TableHead className="w-12 pr-4 text-right font-mono text-xs text-muted-foreground">
                    Ver
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.map((finding) => {
                  const { tag, badgeClass } = getFailureTag(finding.threat_type, finding.severity);
                  const rawFormatted =
                    finding.detected_value.startsWith("'") || finding.detected_value.startsWith("<")
                      ? finding.detected_value
                      : `"${finding.detected_value}"`;

                  return (
                    <TableRow
                      key={finding.id}
                      tabIndex={0}
                      role="button"
                      onClick={() => setSelectedFinding(finding)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedFinding(finding);
                        }
                      }}
                      className="cursor-pointer border-border/70 font-mono text-xs transition-colors hover:bg-accent/60 focus-visible:bg-accent/60"
                    >
                      <TableCell className="pl-4 align-middle">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="outline"
                            className="shrink-0 border-zinc-700 bg-zinc-900 font-mono text-[11px] text-zinc-200 tabular-nums"
                          >
                            {finding.row_index === 0 ? "Global" : `Fila #${finding.row_index}`}
                          </Badge>
                          <span className="max-w-[190px] truncate font-semibold text-zinc-100">
                            {finding.column}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="align-middle">
                        <Badge
                          variant="outline"
                          className={cn("font-mono text-[11px] tracking-tight", badgeClass)}
                        >
                          {tag}
                        </Badge>
                      </TableCell>

                      <TableCell className="max-w-[260px] align-middle">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-block max-w-full truncate rounded border border-red-500/40 bg-red-950/40 px-1.5 py-0.5 text-red-300">
                              {rawFormatted}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-sm break-all font-mono text-xs">
                            {finding.detected_value}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>

                      <TableCell className="align-middle whitespace-normal text-zinc-300">
                        {finding.diagnosis}
                      </TableCell>

                      <TableCell className="pr-4 text-right align-middle">
                        <Eye className="inline size-3.5 text-zinc-400" aria-hidden="true" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {filtered.length > PAGE_SIZE && (
          <CardFooter className="flex items-center justify-between border-t border-border bg-transparent py-3">
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} /{" "}
              {filtered.length}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer border-border bg-background font-mono"
              >
                <ChevronLeft data-icon="inline-start" />
                <span>Anterior</span>
              </Button>
              <span className="px-2 font-mono text-xs text-muted-foreground tabular-nums">
                {safePage}/{totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer border-border bg-background font-mono"
              >
                <span>Siguiente</span>
                <ChevronRight data-icon="inline-end" />
              </Button>
            </div>
          </CardFooter>
        )}
      </Card>

      <RowInspectorDrawer
        selected={selectedFinding}
        allFindings={findings}
        onClose={() => setSelectedFinding(null)}
      />
    </>
  );
}
