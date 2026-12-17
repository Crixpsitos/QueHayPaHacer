"use client"

import type { ReactNode } from "react"
import { SITE_URL } from "@/app/lib/site"
import { PremiumOnly } from "./access"
import { useStudioQuery } from "./useStudioQuery"
import { SummaryError, SummaryLoading } from "./SummaryState"
import { AmbassadorsView } from "../components/ambassadors/AmbassadorsView"
import { AudienceView } from "../components/messaging/AudienceView"
import { CollaboratorsView } from "../components/collaborators/CollaboratorsView"
import { SupportView } from "../components/support/SupportView"
import type { loadAmbassadors, loadAudience } from "../lib/studioLoaders"
import type { StudioCollaboratorsViewModel } from "../view-models/StudioCollaboratorsViewModel"
import type { SupportTicketVM } from "../view-models/StudioSupportViewModel"

/**
 * Pantallas con PERSONAS (nombres de embajadores, audiencia, correos de invitados, tickets): se piden por API y viven solo en
 * memoria del navegador (`persist: false`): volver a la pantalla no repite la petición, pero nada queda en IndexedDB.
 */
function Screen<T>({ name, label, children }: { name: string; label: string; children: (d: T, uid: string) => ReactNode }) {
  return <PremiumOnly label={label}>{(uid) => <ScreenData<T> name={name} uid={uid} label={label}>{children}</ScreenData>}</PremiumOnly>
}
function ScreenData<T>({ name, uid, label, children }: { name: string; uid: string; label: string; children: (d: T, uid: string) => ReactNode }) {
  const { data, isError, refetch } = useStudioQuery<T>(["studio", name, uid], `/api/studio/${name}`)
  if (!data) return isError ? <SummaryError onRetry={() => refetch()} /> : <SummaryLoading label={label} />
  return <>{children(data, uid)}</>
}

export const AmbassadorsClient = () => (
  <Screen<Awaited<ReturnType<typeof loadAmbassadors>>> name="ambassadors" label="Cargando embajadores">{(d) => <AmbassadorsView g={d.g} baseUrl={SITE_URL} eventOptions={d.eventOptions} />}</Screen>
)
export const AudienceClient = () => (
  <Screen<Awaited<ReturnType<typeof loadAudience>>> name="audience" label="Cargando tu audiencia">{(d) => <AudienceView a={d} />}</Screen>
)
export const CollaboratorsClient = () => (
  <Screen<StudioCollaboratorsViewModel> name="collaborators" label="Cargando colaboradores">{(d) => <CollaboratorsView data={d} />}</Screen>
)
export const SupportClient = () => (
  <Screen<SupportTicketVM[]> name="support" label="Cargando soporte">{(d, uid) => <SupportView uid={uid} tickets={d} />}</Screen>
)
