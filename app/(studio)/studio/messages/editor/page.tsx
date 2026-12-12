import { Suspense } from "react"
import type { Metadata } from "next"
import { getStudioPageUid } from "@/app/actions/_session"
import { createServerContainer } from "@/infraestructure/di/container"
import { SITE_URL } from "@/app/lib/site"
import { AUTO_META, AUTO_KINDS, FACTORY, type AutoKind } from "@/domain/entities/messaging/automations"
import type { EmailDoc } from "@/domain/entities/messaging/blocks"
import { EmailEditor, type EditorProps } from "@/presentation/studio/components/messaging/EmailEditor"

export const metadata: Metadata = { title: "Editor de correo" }
type SP = Promise<{ auto?: string; tpl?: string }>

export default function EditorPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-slate-100" aria-busy="true" aria-label="Cargando el editor" />}>
      <EditorData searchParams={searchParams} />
    </Suspense>
  )
}

async function EditorData({ searchParams }: { searchParams: SP }) {
  const uid = await getStudioPageUid()
  if (!uid) return null
  const sp = await searchParams
  const c = createServerContainer()
  const [settings, saved, aud, page, draft] = await Promise.all([c.messagingService.settings(uid), c.messagingService.listTemplates(uid), c.audienceService.get(uid), c.studioService.getOrganizerEvents(uid, { limit: 25 }), c.messagingService.getDraft(uid)])
  const factory = [...AUTO_KINDS, "newEvent" as const].map((k) => ({ key: `f:${k}`, name: FACTORY[k].name, note: FACTORY[k].note, doc: FACTORY[k].doc }))
  const templates = [...factory, ...saved.map((t) => ({ key: `t:${t.id}`, name: t.name, note: "Tuya", doc: t.doc }))]
  const auto = AUTO_KINDS.find((k) => k === sp.auto) as AutoKind | undefined
  let initial: EmailDoc = { subject: "", preheader: "", blocks: [] }
  if (auto) initial = settings.docs[auto] ?? FACTORY[auto].doc
  else if (sp.tpl) initial = templates.find((t) => t.key === sp.tpl)?.doc ?? initial
  else if (draft) initial = draft.doc // vuelve a donde lo dejó
  const mode: EditorProps["mode"] = auto ? { kind: "auto", auto, title: AUTO_META[auto].title } : { kind: "campaign" }
  const g = aud.data
  return (
    <EmailEditor
      key={`${auto ?? ""}${sp.tpl ?? ""}`}
      initial={initial}
      savedAt={!auto && !sp.tpl ? draft?.updatedAt ?? null : null}
      mode={mode}
      siteUrl={SITE_URL}
      senderName={settings.senderName}
      templates={templates}
      events={page.events.filter((e) => e.status === "published").map((e) => ({ id: e.eventId, name: e.name }))}
      groups={[{ key: "recurring", label: "Recurrentes", count: g.recurring }, { key: "lost", label: "Se pierden", count: g.lost }, { key: "newMonth", label: "Nuevos del mes", count: g.newMonth }, { key: "reactivate", label: "Para reactivar", count: g.reactivate }].filter((x) => x.count > 0) as EditorProps["groups"]}
      emailEnabled={c.emailService.enabled}
    />
  )
}
