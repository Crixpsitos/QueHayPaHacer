"use client";

import { ShieldCheck } from "lucide-react";
import { ContractSigner, CommissionNote } from "@/presentation/studio/components/contracts/ContractSigner";

/** Paso «Contrato»: solo existe si el evento es pagado con registro en QueHayPaHacer. Se firma una vez y cubre todos los eventos con cobro. */
export function StepContract({ signed, onSigned }: { signed: boolean; onSigned: () => void }) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#F4F4F5] bg-white p-5 shadow-card">
        <CommissionNote />
      </div>
      <div className="rounded-2xl border border-[#F4F4F5] bg-white p-5 shadow-card">
        {signed ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
            <ShieldCheck className="size-5" /> Ya tienes un contrato vigente: este evento queda cubierto. Continúa.
          </p>
        ) : (
          <ContractSigner onSigned={onSigned} />
        )}
      </div>
    </div>
  );
}
