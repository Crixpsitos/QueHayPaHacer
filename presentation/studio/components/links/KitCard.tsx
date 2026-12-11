"use client"

import { useState } from "react"
import { Download } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { autoLinkHref } from "@/domain/entities/links/autoLinks"
import type { PanelDetail } from "@/presentation/studio/lib/panelModel"
import { CopyButton } from "@/presentation/shared/components/CopyButton"
import { ShareKit } from "@/presentation/shared/components/ShareKit"
import { shareMessage } from "@/presentation/shared/lib/shareKit"
import { Card } from "../insights/Card"

/** «Kit para compartir»: vista del afiche, descarga con QR y el mensaje de WhatsApp listo. */
export function KitCard({ detail, baseUrl }: { detail: PanelDetail; baseUrl: string }) {
  const [open, setOpen] = useState(false)
  const message = shareMessage({ title: detail.name, url: `${baseUrl}${autoLinkHref(detail.type, detail.id, "wa")}` })
  return (
    <Card title="Kit para compartir" subtitle="Listo para publicar">
      <div className="flex h-40 w-32 flex-col justify-between rounded-2xl bg-primary-dark p-3 text-white" aria-hidden>
        <p className="line-clamp-3 font-heading text-[15px] font-extrabold leading-tight">{detail.name}</p>
        <span className="grid size-9 place-items-center self-end rounded-lg bg-white text-[10px] font-bold text-primary-dark">QR</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" size="lg" onClick={() => setOpen(true)} className="h-10 px-4 text-sm font-semibold"><Download aria-hidden />Descargar afiche con QR</Button>
        <CopyButton text={message} label="Copiar mensaje de WhatsApp" className="h-10 min-h-10 rounded-full" />
      </div>
      <p className="mt-4 whitespace-pre-line rounded-2xl bg-zinc-50 p-3 text-[13px] text-zinc-700">{message}</p>
      {open && <ShareKit open kind={detail.type} id={detail.id} title={detail.name} imageUrl={detail.image} onClose={() => setOpen(false)} />}
    </Card>
  )
}
