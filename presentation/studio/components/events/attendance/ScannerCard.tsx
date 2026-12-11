"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useSyncExternalStore, useTransition } from "react"
import { Camera } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { checkInByCodeAction } from "@/app/actions/studio/check-in-by-code.action"
import { Button } from "@/app/components/ui/button"
import { Input } from "@/app/components/ui/input"
import { Card } from "../../insights/Card"
import { BRAND } from "../../insights/theme"
import { AttendanceScannerDialog } from "../registrations/AttendanceScannerDialog"

const subscribe = () => () => {}
const origin = () => window.location.origin

/** «Puerta del evento»: QR real de la página de Puerta (se abre en el celular), código escrito y cámara de este equipo. */
export function ScannerCard({ eventId }: { eventId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState("")
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()
  const base = useSyncExternalStore(subscribe, origin, () => "")
  const doorUrl = `${base}/studio/door/${eventId}`

  const confirm = (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) return
    start(async () => {
      const r = await checkInByCodeAction({ eventId, input: code }).catch(() => null)
      if (r?.success) {
        setMsg({ ok: true, text: r.alreadyConfirmed ? `${r.name} ya estaba confirmado` : `Ingreso confirmado: ${r.name}` })
        setCode("")
        router.refresh()
      } else setMsg({ ok: false, text: r?.error ?? "No se pudo confirmar." })
    })
  }

  return (
    <Card title="Puerta del evento" subtitle="Check-in desde el celular o con el código de la persona">
      <div className="flex items-center gap-4 rounded-2xl p-4" style={{ background: BRAND.cream }}>
        <div className="shrink-0 rounded-xl bg-white p-2 ring-1 ring-zinc-200">
          {base ? <QRCodeSVG value={doorUrl} size={104} fgColor={BRAND.wine} bgColor="#FFFFFF" level="M" title="Código QR de la Puerta del evento" /> : <div className="size-[104px]" aria-hidden />}
        </div>
        <p className="text-[13px] leading-snug text-zinc-700">
          <span className="block font-heading text-[15px] font-bold text-zinc-900">Abre la Puerta en tu celular</span>
          Escanea este código con la cámara del teléfono de quien recibe a la gente. Pide ingresar con su cuenta.
        </p>
      </div>

      <form onSubmit={confirm} className="mt-4">
        <label htmlFor="door-code" className="text-[13px] font-semibold text-zinc-800">Código de la entrada</label>
        <div className="mt-1.5 flex gap-2">
          <Input id="door-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX - XXXX - XXXX" autoComplete="off" className="h-11 min-w-0 flex-1 rounded-full border-border bg-white px-4 font-mono tracking-wider" />
          <Button type="submit" size="lg" disabled={pending || !code.trim()} className="h-11 px-6 text-[15px] font-bold">{pending ? "…" : "Confirmar"}</Button>
        </div>
        <p aria-live="polite" className="mt-1.5 min-h-5 text-[13px]" style={{ color: msg?.ok ? BRAND.good : BRAND.wine }}>{msg?.text}</p>
      </form>

      <div className="mt-1 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="lg" onClick={() => setOpen(true)} className="h-11 px-5 text-[15px] font-semibold"><Camera aria-hidden />Usar la cámara de este equipo</Button>
        <Link href={`/studio/door/${eventId}`} className="inline-flex items-center rounded-full px-3 py-2 text-sm font-semibold text-zinc-700 underline-offset-2 hover:underline">Abrir la Puerta aquí</Link>
      </div>
      <AttendanceScannerDialog eventId={eventId} open={open} onOpenChange={setOpen} />
    </Card>
  )
}
