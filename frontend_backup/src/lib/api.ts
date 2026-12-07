import type { AuditResponse, DemoMode } from "@/types/audit";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:8000";

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: string };
    if (body?.detail) return body.detail;
  } catch {
    // Fallback to HTTP status text
  }
  return `Error del servidor (${res.status} ${res.statusText})`;
}

export async function checkHealth(): Promise<{ status: string; engine: string }> {
  const res = await fetch(`${API_BASE}/api/health`);
  if (!res.ok) {
    throw new Error(await parseError(res));
  }
  return (await res.json()) as { status: string; engine: string };
}

export async function auditFile(file: File): Promise<AuditResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE}/api/audit`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseError(res));
  }
  return (await res.json()) as AuditResponse;
}

export async function runDemo(mode: DemoMode): Promise<AuditResponse> {
  const res = await fetch(`${API_BASE}/api/demo/${mode}`);
  if (!res.ok) {
    throw new Error(await parseError(res));
  }
  return (await res.json()) as AuditResponse;
}

export function getDownloadCleanUrl(): string {
  return `${API_BASE}/api/download-clean`;
}
