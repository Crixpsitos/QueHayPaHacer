import type { Metadata } from "next"
import { Suspense } from "react"
import { Container } from "@/app/components/layout/shared/Container"
import { OfferResponse } from "@/presentation/events/components/OfferResponse"

export const metadata: Metadata = { title: "Tu cupo en la lista de espera", robots: { index: false, follow: false } }

async function Content({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ eventId }, q] = await Promise.all([params, searchParams])
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "")
  return <OfferResponse eventId={eventId} userId={one(q.u)} token={one(q.t)} sessionId={one(q.s) || undefined} />
}

export default function OfferPage(props: { params: Promise<{ eventId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Container className="py-12">
      <Suspense fallback={<div className="mx-auto h-48 w-full max-w-md animate-pulse rounded-3xl bg-muted" aria-busy="true" />}>
        <Content params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </Container>
  )
}
