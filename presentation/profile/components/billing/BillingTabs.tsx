"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/app/components/ui/tabs"
import { ContractsView } from "@/presentation/studio/components/contracts/ContractsView"
import { PaymentsView } from "@/presentation/studio/components/payments/PaymentsView"

/** Contratos y pagos del panel (tableros 17, 42 y 43): las mismas vistas del Estudio, en pestañas. */
export function BillingTabs({ paymentsOn }: { paymentsOn: boolean }) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight">Contratos y pagos</h1>
        <p className="mt-1.5 text-muted-foreground">Lo que firmaste, cómo recibes el dinero y la comisión con QHPA</p>
      </header>
      {paymentsOn ? (
        <Tabs defaultValue="contracts" className="gap-5">
          <TabsList aria-label="Contratos o pagos">
            <TabsTrigger value="contracts" className="px-5 data-[state=active]:bg-primary data-[state=active]:text-white data-active:bg-primary data-active:text-white">Contratos</TabsTrigger>
            <TabsTrigger value="payments" className="px-5 data-[state=active]:bg-primary data-[state=active]:text-white data-active:bg-primary data-active:text-white">Pagos</TabsTrigger>
          </TabsList>
          <TabsContent value="contracts"><ContractsView embedded /></TabsContent>
          <TabsContent value="payments"><PaymentsView embedded contractsHref="/contratos-y-pagos" /></TabsContent>
        </Tabs>
      ) : (
        <ContractsView embedded />
      )}
    </div>
  )
}
