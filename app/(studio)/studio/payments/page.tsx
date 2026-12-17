import type { Metadata } from "next"
import { PaymentsView } from "@/presentation/studio/components/payments/PaymentsView"

export const metadata: Metadata = { title: "Pagos" }

export default function StudioPaymentsPage() {
  return <PaymentsView />
}
