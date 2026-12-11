import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Container } from "@/app/components/layout/shared/Container"
import { SITE_URL } from "@/app/lib/site"
import { createServerContainer } from "@/infraestructure/di/container"
import { conversion, rewardProgress } from "@/domain/entities/growth/ambassador"
import { CopyButton } from "@/presentation/shared/components/CopyButton"

export const metadata: Metadata = { title: "Tu enlace de embajador", robots: { index: false, follow: false } }

const n = (v: number) => v.toLocaleString("es-CO")

/** Pantalla propia del embajador: solo cifras de SU enlace. El código no basta (hace falta el token) y nunca hay nombres ni correos de inscritos. */
async function Content({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ code }, q] = await Promise.all([params, searchParams])
  const c = createServerContainer()
  const amb = await c.ambassadorsService.viewAs(code, typeof q.t === "string" ? q.t : "")
  if (!amb) notFound()
  const snap = (await c.studioSnapshotService.getEventSnapshot(amb.ownerUid, amb.eventId))?.snapshot
  const regs = snap?.regsBySource?.[`amb:${amb.code}`] ?? 0
  const p = rewardProgress(amb.reward, regs, amb.delivered)
  const conv = conversion(amb.clicks, regs)
  const url = `${SITE_URL}/r/amb/${amb.code}`
  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <header className="rounded-3xl p-6 text-white" style={{ background: "#9B0A26" }}>
        <p className="text-sm opacity-90">Hola, {amb.name}</p>
        <h1 className="mt-1 font-heading text-2xl font-extrabold">Tu enlace para {snap?.title ?? "el evento"}</h1>
        <p className="mt-3 break-all rounded-xl bg-white/15 px-3 py-2 font-mono text-sm">{url.replace(/^https?:\/\//, "")}</p>
        <div className="mt-3"><CopyButton text={url} ariaLabel="Copiar mi enlace" /></div>
      </header>
      <dl className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4"><dd className="font-heading text-2xl font-extrabold text-zinc-900">{n(amb.clicks)}</dd><dt className="text-[12px] text-zinc-600">clics</dt></div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4"><dd className="font-heading text-2xl font-extrabold text-zinc-900">{n(regs)}</dd><dt className="text-[12px] text-zinc-600">inscritos</dt></div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-4"><dd className="font-heading text-2xl font-extrabold text-zinc-900">{conv === null ? "—" : `${conv.toLocaleString("es-CO")} %`}</dd><dt className="text-[12px] text-zinc-600">convierte</dt></div>
      </dl>
      {amb.reward.kind === "courtesy" && (
        <p className="rounded-2xl p-4 text-sm text-zinc-800" style={{ background: "#FFF8E7" }}>
          {p.pending > 0 ? `Ganaste ${p.pending} ${p.pending === 1 ? "entrada de cortesía" : "entradas de cortesía"}. El organizador te la entrega.` : `Te faltan ${p.toNext} inscritos para tu próxima entrada de cortesía.`}
        </p>
      )}
      {amb.reward.kind === "amount" && <p className="rounded-2xl p-4 text-sm text-zinc-800" style={{ background: "#FFF8E7" }}>Por cada inscrito con tu enlace recibes ${n(amb.reward.amount ?? 0)}. El organizador te lo paga directamente.</p>}
      {amb.reward.kind === "recognition" && <p className="rounded-2xl p-4 text-sm text-zinc-800" style={{ background: "#FFF8E7" }}>Apareces como embajador del evento. ¡Gracias por compartirlo!</p>}
      <p className="text-center text-[12px] text-zinc-600">Aquí solo ves cifras de tu enlace. No ves nombres ni correos de quienes se inscriben.</p>
    </div>
  )
}

export default function AmbassadorPage(props: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Container className="py-12">
      <Suspense fallback={<div className="mx-auto h-48 w-full max-w-md animate-pulse rounded-3xl bg-muted" aria-busy="true" />}>
        <Content {...props} />
      </Suspense>
    </Container>
  )
}
