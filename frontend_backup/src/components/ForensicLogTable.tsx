import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, FileSearch, Search } from "lucide-react";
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
import { cn } from "@/lib/utils";
import type { Finding, Severity } from "@/types/audit";

interface ForensicLogTableProps {
  findings: Finding[];
  severityCounts: Record<Severity, number>;
}

const PAGE_SIZE = 25;

const SEVERITY_META: Record<
  Severity,
  { label: string; badgeClass: string }
> = {
  critical: {
    label: "Crítico",
    badgeClass: "border-[#ef4444]/50 bg-[#ef4444]/15 text-[#ef4444]",
  },
  high: {
    label: "Alto",
    badgeClass: "border-[#ef4444]/35 bg-[#ef4444]/10 text-[#fca5a5]",
  },
  medium: {
    label: "Medio",
    badgeClass: "border-[#f59e0b]/45 bg-[#f59e0b]/15 text-[#f59e0b]",
  },
  low: {
    label: "Bajo",
    badgeClass: "border-border bg-secondary text-muted-foreground",
  },
};

export function ForensicLogTable({ findings, severityCounts }: ForensicLogTableProps) {
  const [severityFilter, setSeverityFilter] = useState<"all" | Severity>("all");
  const [layerFilter, setLayerFilter] = useState<"all" | 1 | 2 | 3>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      if (severityFilter !== "all" && f.severity !== severityFilter) return false;
      if (layerFilter !== "all" && f.layer !== layerFilter) return false;
      if (!q) return true;
      return (
        String(f.row_index).includes(q) ||
        f.column.toLowerCase().includes(q) ||
        f.threat_type.toLowerCase().includes(q) ||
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
    <Card className="border border-border bg-card ring-0">
      <CardHeader className="gap-3 border-b border-border pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-base font-semibold text-foreground">
              Bitácora Forense de Hallazgos
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Trazabilidad fila por fila de corrupción estructural, anomalías multivariadas ML e incoherencias semánticas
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
              placeholder="Filtrar por fila, columna o amenaza..."
              className="h-8 border-border bg-background pl-8 text-xs"
              aria-label="Buscar en bitácora forense"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={severityFilter} onValueChange={handleSeverityChange}>
            <TabsList className="h-8 border border-border bg-background">
              <TabsTrigger value="all" className="cursor-pointer px-2.5 text-xs">
                Todas ({findings.length})
              </TabsTrigger>
              <TabsTrigger value="critical" className="cursor-pointer px-2.5 text-xs">
                Crítico ({severityCounts.critical})
              </TabsTrigger>
              <TabsTrigger value="high" className="cursor-pointer px-2.5 text-xs">
                Alto ({severityCounts.high})
              </TabsTrigger>
              <TabsTrigger value="medium" className="cursor-pointer px-2.5 text-xs">
                Medio ({severityCounts.medium})
              </TabsTrigger>
              <TabsTrigger value="low" className="cursor-pointer px-2.5 text-xs">
                Bajo ({severityCounts.low})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: "all", label: "Todas las capas" },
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
            <p className="text-sm font-medium text-foreground">
              {findings.length === 0
                ? "Sin anomalías registradas en esta auditoría"
                : "Ningún hallazgo coincide con los filtros activos"}
            </p>
            <p className="text-xs text-muted-foreground">
              {findings.length === 0
                ? "El dataset superó las cuatro capas forenses sin incidentes."
                : "Ajusta la severidad, capa o término de búsqueda para ver otros registros."}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="w-20 pl-4 font-mono text-xs text-muted-foreground">#Fila</TableHead>
                <TableHead className="w-24 font-mono text-xs text-muted-foreground">Capa</TableHead>
                <TableHead className="w-40 text-xs text-muted-foreground">Columna</TableHead>
                <TableHead className="w-56 text-xs text-muted-foreground">Tipo de Amenaza</TableHead>
                <TableHead className="w-24 text-xs text-muted-foreground">Severidad</TableHead>
                <TableHead className="w-56 text-xs text-muted-foreground">Valor Detectado</TableHead>
                <TableHead className="pr-4 text-xs text-muted-foreground">Diagnóstico Técnico</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((finding) => {
                const sev = SEVERITY_META[finding.severity];
                return (
                  <TableRow key={finding.id} className="border-border/70 hover:bg-accent/50">
                    <TableCell className="pl-4 font-mono text-xs font-medium text-foreground tabular-nums">
                      {finding.row_index === 0 ? "Global" : `#${finding.row_index}`}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                      Capa {finding.layer}
                    </TableCell>
                    <TableCell className="max-w-[170px] truncate font-mono text-xs text-foreground">
                      {finding.column}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-foreground">
                      {finding.threat_type}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("font-mono text-[11px]", sev.badgeClass)}>
                        {sev.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[220px] font-mono text-xs text-foreground/90">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="block truncate cursor-help rounded bg-background px-1.5 py-0.5">
                            {finding.detected_value}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="max-w-sm break-all font-mono text-xs">
                          {finding.detected_value}
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell className="max-w-md pr-4 text-xs whitespace-normal text-muted-foreground">
                      {finding.diagnosis}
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
            Mostrando {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} de{" "}
            {filtered.length} hallazgos
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer border-border bg-background"
            >
              <ChevronLeft data-icon="inline-start" />
              <span>Anterior</span>
            </Button>
            <span className="px-2 font-mono text-xs text-muted-foreground tabular-nums">
              {safePage} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="cursor-pointer border-border bg-background"
            >
              <span>Siguiente</span>
              <ChevronRight data-icon="inline-end" />
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
