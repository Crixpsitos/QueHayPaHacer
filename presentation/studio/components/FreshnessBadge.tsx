"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { timeAgoEs } from "@/domain/entities/studio/snapshotMath";

export type ForceRefreshResult = { ok: true } | { ok: false; waitSeconds: number };

interface FreshnessBadgeProps {
  /** Cuándo se calculó el dato (ms). */
  updatedAt: number;
  /** Hora del servidor al pintar: así servidor y cliente muestran el mismo texto al hidratar. */
  serverNow: number;
  /** Otro proceso está recalculando: se muestra lo anterior. */
  refreshing?: boolean;
  /** Server action «Actualizar ahora» (máx. una vez por minuto). */
  action: () => Promise<ForceRefreshResult>;
  /** Modo cliente (React Query): se llama tras actualizar, en vez de refrescar la ruta del servidor. */
  onDone?: () => void;
}

/** «Actualizado hace X» + «Actualizar ahora». Texto con icono, nunca solo color. */
export function FreshnessBadge({ updatedAt, serverNow, refreshing = false, action, onDone }: FreshnessBadgeProps) {
  const router = useRouter();
  const [clientNow, setClientNow] = useState(serverNow);
  // Nunca por debajo de la hora del servidor (tras «Actualizar ahora» llegan props nuevas).
  const now = Math.max(serverNow, clientNow);
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setClientNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const run = () =>
    startTransition(async () => {
      const r = await action().catch(() => ({ ok: false as const, waitSeconds: 0 }));
      if (r.ok) {
        setNotice(null);
        if (onDone) onDone();
        else router.refresh();
      } else {
        setNotice(r.waitSeconds > 0 ? `Ya está al día. Puedes volver a actualizar en ${r.waitSeconds} s.` : "No se pudo actualizar. Intenta de nuevo.");
      }
    });

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500" aria-live="polite">
      <span>{refreshing ? "Actualizando… mostrando lo anterior" : `Actualizado ${timeAgoEs(now, updatedAt)}`}</span>
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 font-medium text-primary hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:opacity-60"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} aria-hidden />
        {pending ? "Actualizando…" : "Actualizar ahora"}
      </button>
      {notice && <span className="text-amber-700">{notice}</span>}
    </div>
  );
}
