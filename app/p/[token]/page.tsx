import type { Metadata } from "next"
import { Suspense } from "react"
import { LinkApproval } from "@/presentation/studio/components/payments/LinkApproval"

// Credencial en la URL: nunca indexar ni enviar por referrer.
export const metadata: Metadata = { title: "Aprobar pago", robots: { index: false, follow: false }, referrer: "no-referrer" }

export default function ApproveLinkPage({ params }: { params: Promise<{ token: string }> }) {
  return <Suspense fallback={null}><Inner params={params} /></Suspense>
}

async function Inner({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <LinkApproval token={token} />
}
