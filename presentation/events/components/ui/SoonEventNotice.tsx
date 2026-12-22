"use client";

import { useState } from "react";
import { Clock } from "lucide-react";
import { soonEventNotice } from "@/presentation/events/lib/soonEventNotice";
import { cn } from "@/app/lib/utils/cn";

/** Aviso amarillo (rojo suave si empieza en <24 h): informa, nunca bloquea. `onChangeDate` agrega el botón «Cambiar la fecha». */
export function SoonEventNotice({ startDate, contractPending = false, onChangeDate }: { startDate?: string; contractPending?: boolean; onChangeDate?: () => void }) {
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const [now] = useState(() => new Date());
  const notice = soonEventNotice(startDate, contractPending, now);
  if (!notice || hiddenFor === startDate) return null;
  return (
    <div role="status" className={cn("rounded-2xl border p-4 sm:p-5", notice.urgent ? "border-red-200 bg-red-50" : "border-amber-300 bg-amber-50")}>
      <p className="flex items-center gap-2 text-base font-bold text-primary-dark">
        <Clock className="size-5 shrink-0 text-amber-700" /> Tu evento empieza {notice.when}
      </p>
      <p className="mt-1 text-sm text-amber-900">Puedes publicarlo igual. Esto es lo que funcionará distinto:</p>
      <ul className="mt-2 divide-y divide-amber-200/70">
        {notice.items.map((i) => (
          <li key={i.key} className="py-2 text-sm">
            <b className="text-[#09090B]">{i.title}</b>
            <span className="block text-amber-900">{i.body}</span>
          </li>
        ))}
      </ul>
      {(onChangeDate || startDate) && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setHiddenFor(startDate ?? null)} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white">Entendido, continuar</button>
          {onChangeDate && <button type="button" onClick={onChangeDate} className="rounded-full border border-[#E4E4E7] bg-white px-4 py-2 text-sm font-semibold">Cambiar la fecha</button>}
        </div>
      )}
    </div>
  );
}
