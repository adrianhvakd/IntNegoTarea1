import { useRef, useState } from "react";
import { FileSpreadsheet, Loader2, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface UploadDropzoneProps {
  isUploading: boolean;
  compact: boolean;
  activeFilename?: string;
  onFileSelected: (file: File) => void;
}

const ACCEPTED_EXT = [".csv", ".xlsx", ".xls", ".json"];

export function UploadDropzone({
  isUploading,
  compact,
  activeFilename,
  onFileSelected,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || isUploading) return;
    const file = files[0];
    onFileSelected(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUploading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "rounded-xl border border-dashed bg-card transition-colors",
        isDragging ? "border-[#10b981] bg-[#10b981]/5" : "border-border",
        compact ? "px-4 py-3" : "px-6 py-10"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_EXT.join(",")}
        className="sr-only"
        aria-label="Seleccionar dataset para auditoría forense"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {compact ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground">
              {isUploading ? (
                <Loader2 className="size-4 animate-spin text-[#10b981]" />
              ) : (
                <FileSpreadsheet className="size-4" />
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-medium text-foreground">
                  {activeFilename ? `Archivo auditado: ${activeFilename}` : "Auditar nuevo dataset"}
                </span>
                <Badge variant="outline" className="hidden font-mono text-[11px] sm:inline-flex">
                  .CSV · .XLSX · .JSON
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {isUploading
                  ? "Ejecutando motor forense de 4 capas (Estructura, IsolationForest, Semántica y Cuarentena)..."
                  : "Arrastra un archivo aquí o selecciona uno desde tu equipo para reemplazar la auditoría actual."}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="shrink-0 cursor-pointer border-border bg-background hover:bg-accent"
          >
            {isUploading ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <UploadCloud data-icon="inline-start" />
            )}
            <span>Subir Archivo</span>
          </Button>
        </div>
      ) : (
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-background text-[#10b981]">
            {isUploading ? (
              <Loader2 className="size-6 animate-spin" />
            ) : (
              <UploadCloud className="size-6" />
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              Arrastra tu dataset para auditoría forense pre-entrenamiento
            </h2>
            <p className="text-sm text-muted-foreground">
              Analiza integridad estructural, outliers univariados, envenenamiento multivariado con{" "}
              <span className="font-mono text-foreground">IsolationForest + PCA 2D</span> e inyecciones de texto.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant="secondary" className="font-mono text-xs">
              .CSV
            </Badge>
            <Badge variant="secondary" className="font-mono text-xs">
              .XLSX
            </Badge>
            <Badge variant="secondary" className="font-mono text-xs">
              .JSON
            </Badge>
          </div>

          {isUploading ? (
            <div className="flex w-full max-w-sm flex-col gap-2">
              <Progress value={72} className="h-1.5" />
              <span className="font-mono text-xs text-muted-foreground">
                Ejecutando análisis forense de 4 capas en Python...
              </span>
            </div>
          ) : (
            <Button
              type="button"
              size="lg"
              onClick={() => inputRef.current?.click()}
              className="cursor-pointer bg-foreground text-background hover:bg-foreground/90"
            >
              <UploadCloud data-icon="inline-start" />
              <span>Seleccionar archivo (.csv, .xlsx, .json)</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
