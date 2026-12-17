import { Suspense } from "react"
import type { Metadata } from "next"
import { createServerContainer } from "@/infraestructure/di/container"

export const metadata: Metadata = { title: "Verificar contrato", robots: { index: false, follow: false } }
const fmt = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }) : "—")
const LABEL = { active: "Vigente", ended: "Terminado", replaced: "Reemplazado", rejected: "Rechazado", awaiting_signature: "Sin firmar" } as const

async function Result({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params
  const v = await createServerContainer().contractsService.verify(codigo.toLowerCase())
  if (!v) return <p className="text-sm text-zinc-600">No encontramos un contrato firmado con ese código.</p>
  return (
    <div className="space-y-2 text-sm">
      <p className="text-lg font-extrabold">{v.number} · {LABEL[v.status]}</p>
      <p>Firmado por <b>{v.party}</b> el {fmt(v.signedAt)}.</p>
      <p className="break-all text-zinc-500">Huella SHA-256 del texto firmado: <code>{v.textHash}</code></p>
      <p className="text-zinc-500">Si el texto que tienes produce la misma huella, es el contrato que se firmó.</p>
    </div>
  )
}

export default function VerifyPage({ params }: { params: Promise<{ codigo: string }> }) {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="mb-4 text-xl font-extrabold">Verificación de contrato</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Verificando…</p>}><Result params={params} /></Suspense>
    </main>
  )
}
