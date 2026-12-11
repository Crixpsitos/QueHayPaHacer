"use client"

import { Download } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { downloadCsv, toCsv } from "../../lib/csv"
import { STATE_LABEL } from "./StateChip"
import type { EventRow } from "@/domain/entities/studio/insights/eventRows"

const day = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" })

/** «Exportar»: la lista que ves (con el filtro y la búsqueda aplicados) a CSV. Sin datos personales: son cifras de tus eventos. */
export function ExportEventsButton({ rows }: { rows: EventRow[] }) {
  const run = () => {
    const csv = toCsv(
      ["Evento", "Fecha", "Lugar", "Estado", "Vistas", "Inscritos", "Cupo %", "Salud"],
      rows.map((r) => [r.title, r.startDate ? day.format(new Date(r.startDate)) : "", r.venue ?? "", STATE_LABEL[r.state], String(r.views), String(r.registered), r.fillPct === null ? "" : String(r.fillPct), r.healthScore === null ? "" : String(r.healthScore)]),
    )
    downloadCsv("mis-eventos.csv", csv)
  }
  return (
    <Button type="button" variant="outline" size="lg" onClick={run} disabled={rows.length === 0} className="h-11 px-5 text-[15px] font-semibold">
      <Download aria-hidden />Exportar
    </Button>
  )
}
