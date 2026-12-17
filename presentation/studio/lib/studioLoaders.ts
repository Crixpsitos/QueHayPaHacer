import { createServerContainer } from "@/infraestructure/di/container"
import { buildAmbassadors, type AmbEvent } from "./ambassadorsModel"
import type { StudioCollaboratorsViewModel } from "../view-models/StudioCollaboratorsViewModel"
import type { SupportTicketVM } from "../view-models/StudioSupportViewModel"

/** Datos de cada pantalla de Studio, en un solo lugar: los usan la página (servidor) y la API `/api/studio/*` (cliente). */

export async function loadAmbassadors(uid: string) {
  const c = createServerContainer()
  const [docs, page] = await Promise.all([c.ambassadorsService.listMine(uid), c.studioService.getOrganizerEvents(uid, { limit: 25 })])
  const published = page.events.filter((e) => e.status === "published")
  // Archivos JSON de los eventos con embajadores (sin consultas por evento).
  const ids = [...new Set(docs.map((d) => d.eventId))].slice(0, 25)
  const events: Record<string, AmbEvent> = {}
  await Promise.all(ids.map(async (id) => {
    const s = (await c.studioSnapshotService.getEventSnapshot(uid, id))?.snapshot
    events[id] = { name: s?.title ?? published.find((e) => e.eventId === id)?.name ?? "Evento", regsBySource: s?.regsBySource, registrations: s?.counts.registrations ?? 0 }
  }))
  return { g: buildAmbassadors(docs, events), eventOptions: published.map((e) => ({ id: e.eventId, name: e.name })) }
}

export const loadAudience = (uid: string) => createServerContainer().audienceService.get(uid)

export async function loadCollaborators(uid: string): Promise<StudioCollaboratorsViewModel> {
  const { studioService } = createServerContainer()
  const [received, sent, network] = await Promise.all([studioService.getReceivedInvitations(uid), studioService.getSentInvitations(uid), studioService.getCollaborators(uid)])
  return {
    received: received.map((i) => ({ id: i.id, fromUid: i.fromUid, fromDisplayName: i.fromDisplayName, fromPhotoURL: i.fromPhotoURL, fromCreatorVerified: i.fromCreatorVerified, invitedAt: i.invitedAt.toISOString() })),
    sent: sent.map((i) => ({ id: i.id, toDisplayName: i.toDisplayName, toPhotoURL: i.toPhotoURL, toEmail: i.toEmail, invitedAt: i.invitedAt.toISOString() })),
    network: network.map((c) => ({ refId: c.refId, kind: c.kind, displayName: c.displayName, photoURL: c.photoURL, creatorVerified: c.creatorVerified })),
  }
}

export async function loadSupport(uid: string): Promise<SupportTicketVM[]> {
  const tickets = await createServerContainer().studioService.getSupportTickets(uid)
  return tickets.map((t) => ({ id: t.id, subject: t.subject, category: t.category, status: t.status, createdAt: t.createdAt.toISOString() }))
}
