import { notFound } from "next/navigation"
import { requireEventPermission } from "@/app/actions/_session"
import { PaymentsReview } from "@/presentation/studio/components/payments/PaymentsReview"

export const metadata = { title: "Pagos por revisar" }

export default async function EventPaymentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const access = await requireEventPermission(id, "view_event_studio")
  if (!access) notFound()
  return <PaymentsReview eventId={id} />
}
