import type { Metadata } from "next";
import Link from "@/app/components/ui/navigation/IntentLink";
import { MessageSquareHeart } from "lucide-react";
import { Button } from "@/app/components/ui/button";

export const metadata: Metadata = { title: "Ayuda" };

const GROUPS = [
  {
    title: "Cuando asistes",
    items: [
      { q: "¿Dónde está mi código QR?", a: "En Mis inscripciones, botón «Ver mi entrada». Sale solo en eventos que usan control de asistencia; en los demás tu inscripción queda confirmada sin QR." },
      { q: "Pagué y sigue pendiente", a: "Sube el comprobante desde Mis inscripciones antes de que venza el plazo de tu cupo. El pago se confirma cuando el organizador lo aprueba." },
      { q: "Estoy en lista de espera", a: "Si se libera un cupo te avisamos por correo, con un enlace y un plazo para confirmarlo." },
    ],
  },
  {
    title: "Cuando organizas",
    items: [
      { q: "Mi evento dice «En revisión»", a: "Lo estamos revisando. Te avisamos en Avisos cuando quede publicado o si hay algo que corregir." },
      { q: "¿Cómo cobro una entrada?", a: "Firma tu contrato en Contratos y pagos y agrega un método de cobro. El dinero va directo a ti." },
      { q: "Mi sitio no aparece destacado", a: "Un sitio se destaca cuando tiene al menos un evento en los próximos 7 días." },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-9 lg:py-9">
      <div className="max-w-[900px] space-y-5">
        <header>
          <h1 className="font-heading text-3xl font-bold tracking-tight">Ayuda</h1>
          <p className="mt-1.5 text-muted-foreground">Respuestas cortas a lo que más se pregunta</p>
        </header>
        {GROUPS.map((g) => (
          <section key={g.title} className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-semibold">{g.title}</h2>
            <div className="mt-2 divide-y divide-border">
              {g.items.map((t) => (
                <details key={t.q} className="group py-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
                    {t.q}
                    <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-90">›</span>
                  </summary>
                  <p className="pb-2 text-sm leading-relaxed text-muted-foreground">{t.a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
        <aside className="flex flex-wrap items-center gap-4 rounded-2xl border border-primary/25 bg-primary-light/60 p-5">
          <MessageSquareHeart aria-hidden className="size-6 text-primary" />
          <p className="min-w-0 flex-1 text-sm"><b>¿No está tu respuesta?</b> Escríbenos y te contestamos.</p>
          <Button asChild><Link href="/contactanos">Contactar</Link></Button>
        </aside>
      </div>
    </div>
  );
}
