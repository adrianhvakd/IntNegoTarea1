import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getFailureTag } from "@/lib/forensicTags";
import { cn } from "@/lib/utils";
import type { Finding } from "@/types/audit";

interface RowInspectorDrawerProps {
  selected: Finding | null;
  allFindings: Finding[];
  onClose: () => void;
}

export function RowInspectorDrawer({
  selected,
  allFindings,
  onClose,
}: RowInspectorDrawerProps) {
  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, onClose]);

  const rowFindings = selected
    ? selected.row_index > 0
      ? allFindings.filter((f) => f.row_index === selected.row_index)
      : [selected]
    : [];

  const cellFindingsMap = new Map<string, Finding[]>();
  const rowLevelFindings: Finding[] = [];

  for (const rf of rowFindings) {
    if (rf.column.startsWith("*")) {
      rowLevelFindings.push(rf);
    } else {
      const list = cellFindingsMap.get(rf.column) ?? [];
      list.push(rf);
      cellFindingsMap.set(rf.column, list);
    }
  }

  const rowEntries = selected ? Object.entries(selected.row_data || {}) : [];
  const selectedTag = selected ? getFailureTag(selected.threat_type, selected.severity) : null;

  return (
    <AnimatePresence>
      {selected && selectedTag && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Inspector forense de fila ${selected.row_index}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-zinc-800 bg-[#09090b] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 bg-[#121215] px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-zinc-100">
                  {selected.row_index === 0 ? `Global · ${selected.column}` : `Fila #${selected.row_index}`}
                </span>
                <Badge
                  variant="outline"
                  className={cn("font-mono text-[11px]", selectedTag.badgeClass)}
                >
                  {selectedTag.tag}
                </Badge>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={onClose}
                aria-label="Cerrar inspector de fila"
                className="cursor-pointer text-zinc-400 hover:text-zinc-100"
              >
                <X />
              </Button>
            </div>

            {/* Body */}
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
              {/* Row-level findings (e.g., Duplicado / Envenenado ML) */}
              {rowLevelFindings.length > 0 && (
                <div className="flex flex-col gap-2">
                  {rowLevelFindings.map((rf) => {
                    const meta = getFailureTag(rf.threat_type, rf.severity);
                    return (
                      <div
                        key={rf.id}
                        className="flex flex-col gap-1 rounded-lg border border-red-500 bg-red-950/40 px-3.5 py-2.5 font-mono text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-red-400">{meta.tag}</span>
                          <span className="text-[11px] text-red-300/80">{rf.column}</span>
                        </div>
                        <span className="text-red-100">{rf.diagnosis}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Full Row Key-Value Inspection */}
              {rowEntries.length === 0 ? (
                <div className="rounded-lg border border-zinc-800 bg-[#121215] p-4 font-mono text-xs text-zinc-300">
                  <span className="block font-semibold text-red-400">{selectedTag.tag}</span>
                  <span className="mt-1 block">{selected.diagnosis}</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
                    <span>Celdas de la fila ({rowEntries.length})</span>
                    <span>col: valor</span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {rowEntries.map(([col, val]) => {
                      const cellIssues = cellFindingsMap.get(col) ?? [];
                      const hasCellFail = cellIssues.length > 0;
                      const formattedVal = val === "" ? "<vacío>" : `"${val}"`;

                      return (
                        <div
                          key={col}
                          className={cn(
                            "flex flex-col gap-1 rounded-lg border px-3.5 py-2.5 font-mono text-xs",
                            hasCellFail
                              ? "border-red-500 bg-red-950/40"
                              : "border-zinc-800 bg-[#121215]"
                          )}
                        >
                          {hasCellFail && (
                            <div className="flex flex-col gap-0.5 pb-1">
                              {cellIssues.map((issue) => {
                                const meta = getFailureTag(issue.threat_type, issue.severity);
                                return (
                                  <span
                                    key={issue.id}
                                    className="text-[11px] font-semibold text-red-400"
                                  >
                                    {meta.tag}: {issue.diagnosis}
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span
                              className={cn(
                                "font-semibold",
                                hasCellFail ? "text-red-300" : "text-zinc-400"
                              )}
                            >
                              {col}:
                            </span>
                            <span
                              className={cn(
                                "break-all",
                                hasCellFail ? "font-semibold text-red-100" : "text-zinc-100"
                              )}
                            >
                              {formattedVal}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
