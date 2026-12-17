import type { Metadata } from "next"
import { ContractsView } from "@/presentation/studio/components/contracts/ContractsView"

export const metadata: Metadata = { title: "Contratos" }

// Los datos se piden desde el cliente con la sesión (Server Actions): la página es estática.
export default function StudioContractsPage() {
  return <ContractsView />
}
