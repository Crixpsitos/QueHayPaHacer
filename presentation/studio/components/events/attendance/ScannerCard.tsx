"use client"

import Link from "next/link"
import { useState } from "react"
import { QrCode, Smartphone } from "lucide-react"
import { Card } from "../../insights/Card"
import { BRAND } from "../../insights/theme"
import { AttendanceScannerDialog } from "../registrations/AttendanceScannerDialog"

/** «Entrada con QR»: abre el escáner de siempre y manda a la Puerta celular. Solo con permiso de escanear (lo decide la página). */
export function ScannerCard({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Card title="Entrada con QR" subtitle="Escanea la entrada de cada persona">
      <button type="button" onClick={() => setOpen(true)} className="flex h-40 w-full flex-col items-center justify-center gap-3 rounded-2xl text-white focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: BRAND.wine, outlineColor: BRAND.wine }}>
        <QrCode className="size-12" aria-hidden />
        <span className="text-[15px] font-semibold">Apuntar la cámara al código</span>
      </button>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white" style={{ background: BRAND.wine }}>
          <QrCode className="size-4" aria-hidden />Abrir cámara
        </button>
        <Link href={`/studio/events/${eventId}/door`} className="inline-flex items-center gap-2 rounded-full border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-50">
          <Smartphone className="size-4" aria-hidden />Puerta en el celular
        </Link>
      </div>
      <AttendanceScannerDialog eventId={eventId} open={open} onOpenChange={setOpen} />
    </Card>
  )
}
