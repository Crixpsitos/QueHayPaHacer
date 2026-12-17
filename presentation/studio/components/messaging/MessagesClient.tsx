"use client"

import { useState, useTransition } from "react"
import { useStudioRefresh } from "../../query/refresh"
import Link from "next/link"
import { Trash2 } from "lucide-react"
import { Switch } from "@/app/components/ui/switch"
import { Button } from "@/app/components/ui/button"
import { Input } from "@/app/components/ui/input"
import { deleteTemplateAction, saveMessageSettingsAction } from "@/app/actions/studio/messaging.action"
import { notify } from "@/presentation/shared/lib/notify"
import type { AutoKind } from "@/domain/entities/messaging/automations"

export function AutoRow({ kind, title, sub, enabled, disabled }: { kind: AutoKind; title: string; sub: string; enabled: boolean; disabled: boolean }) {
  const refresh = useStudioRefresh()
  const [on, setOn] = useState(enabled)
  const [pending, start] = useTransition()
  const toggle = (v: boolean) => { setOn(v); start(async () => { const r = await saveMessageSettingsAction({ enabled: { [kind]: v } }); if (!r.success) { setOn(!v); notify.error(r.error) } else refresh() }) }
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1"><p className="text-sm font-bold text-zinc-900">{title}</p><p className="text-[13px] text-zinc-600">{sub}</p></div>
      <Button asChild variant="outline" size="sm"><Link href={`/studio/messages/editor?auto=${kind}`}>Editar</Link></Button>
      <Switch checked={on} disabled={pending || disabled} onCheckedChange={toggle} aria-label={`Activar: ${title}`} />
    </li>
  )
}

export function SenderForm({ senderName, replyTo, verified }: { senderName: string; replyTo: string; verified: boolean }) {
  const refresh = useStudioRefresh()
  const [name, setName] = useState(senderName)
  const [reply, setReply] = useState(replyTo)
  const [pending, start] = useTransition()
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await saveMessageSettingsAction({ senderName: name, replyTo: reply }); if (!r.success) return notify.error(r.error); notify.success("Guardado."); refresh() }) }}>
      <label className="block text-[13px] font-semibold text-zinc-800">Nombre del remitente<Input className="mt-1 font-normal" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Casa Taller" /></label>
      <p className="-mt-1 text-xs text-zinc-600">Se ve como «{name.trim() || "Tu nombre"} via QHPA». El correo de envío es el de la plataforma.</p>
      <label className="block text-[13px] font-semibold text-zinc-800">Responder a<Input className="mt-1 font-normal" type="email" value={reply} maxLength={120} onChange={(e) => setReply(e.target.value)} placeholder="tu@correo.com" /></label>
      <Button type="submit" size="sm" disabled={pending}>Guardar</Button>
      <p className="text-xs text-zinc-600">{verified ? "El envío de correo está configurado en este ambiente." : "El envío de correo aún no está configurado en este ambiente."}</p>
    </form>
  )
}

export function DeleteTemplate({ id, name }: { id: string; name: string }) {
  const refresh = useStudioRefresh()
  const [pending, start] = useTransition()
  return <button type="button" disabled={pending} aria-label={`Borrar plantilla ${name}`} onClick={() => start(async () => { const r = await deleteTemplateAction(id); if (!r.success) return notify.error(r.error); refresh() })} className="rounded-full p-2 text-zinc-600 hover:bg-zinc-100"><Trash2 className="size-4" aria-hidden /></button>
}
