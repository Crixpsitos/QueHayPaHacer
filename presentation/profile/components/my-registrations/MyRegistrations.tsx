"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Image from "next/image";
import Link from "@/app/components/ui/navigation/IntentLink"
import { useRouter } from "next/navigation";
import { CalendarSearch, Clock, ExternalLink, MapPin, QrCode, Upload } from "lucide-react";
import { cancelRegistrationAction } from "@/app/actions/events/cancel-registration.action";
import { myOpenPaymentsAction, type PendingPayment } from "@/app/actions/payments/payments.action";
import { Button } from "@/app/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/app/components/ui/dialog";
import { cn } from "@/app/lib/utils/cn";
import {
  canCancel,
  canShowCheckInQr,
  splitRegistrations,
  statusLabel,
  type UserRegistrationItem,
} from "@/domain/entities/EventRegistration/myRegistrations";
import { dateParts, formatTimeRange } from "@/presentation/events/components/detail/format";
import { PayDialog } from "@/presentation/events/components/payments/PayDialog";
import { CheckInQrDialog } from "./CheckInQrDialog";
import { notify } from "@/presentation/shared/lib/notify";
import { invalidateMyData } from "@/app/lib/clientCache/clientCache";

const keyOf = (r: UserRegistrationItem) => `${r.eventId}/${r.sessionId ?? ""}`;
const hrefOf = (r: UserRegistrationItem) =>
  r.sessionId ? `/eventos/${r.eventRef}/sessions/${r.sessionRef}` : `/eventos/${r.eventRef}`;

type Tab = "upcoming" | "past" | "canceled";
const TABS: { value: Tab; label: string }[] = [
  { value: "upcoming", label: "Próximas" },
  { value: "past", label: "Pasadas" },
  { value: "canceled", label: "Canceladas" },
];
const EMPTY: Record<Tab, string> = {
  upcoming: "No tienes inscripciones vigentes.",
  past: "Aquí verás los eventos a los que ya asististe.",
  canceled: "No has cancelado ninguna inscripción.",
};
const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`;
const hoursLeft = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); return m >= 60 ? `${Math.floor(m / 60)} h` : `${m} min`; };

export function MyRegistrations({ items }: { items: UserRegistrationItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<UserRegistrationItem | null>(null);
  const [qrTarget, setQrTarget] = useState<UserRegistrationItem | null>(null);
  const [tab, setTab] = useState<Tab>("upcoming");
  // `now` se fija al montar para que el corte próxima/pasada no cambie entre renders.
  const [now] = useState(() => Date.now());

  const split = splitRegistrations(items, now);
  const lists: Record<Tab, UserRegistrationItem[]> = {
    upcoming: split.upcoming,
    past: split.past.filter((r) => r.status !== "canceled"),
    canceled: items.filter((r) => r.status === "canceled"),
  };

  // Pagos que esperan comprobante: viven aparte (el cupo está apartado, aún no hay inscripción).
  const [payments, setPayments] = useState<PendingPayment[]>([]);
  const [payTarget, setPayTarget] = useState<PendingPayment | null>(null);
  const loadPayments = useCallback(() => { void myOpenPaymentsAction().then((r) => r.success && setPayments(r.items)); }, []);
  useEffect(loadPayments, [loadPayments]);

  const confirmCancel = () => {
    if (!target) return;
    const r = target;
    startTransition(async () => {
      const res = await cancelRegistrationAction({ eventId: r.eventId, sessionId: r.sessionId });
      void invalidateMyData();
      if (res.success) {
        notify.success("Inscripción cancelada");
        setTarget(null);
        router.refresh();
      } else {
        notify.error(res.error ?? "No se pudo cancelar la inscripción.");
      }
    });
  };

  const visible = lists[tab];
  const empty = items.length === 0 && payments.length === 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight">Mis inscripciones</h1>
          <p className="mt-1.5 text-muted-foreground">Entradas, pagos y lista de espera en un solo lugar</p>
        </div>
        {!empty && (
          <div role="tablist" aria-label="Filtrar inscripciones" className="flex gap-1 rounded-full border border-border bg-card p-1">
            {TABS.map((t) => (
              <button
                key={t.value} type="button" role="tab" aria-selected={tab === t.value} onClick={() => setTab(t.value)}
                className={cn("min-h-9 rounded-full px-4 text-sm font-semibold", tab === t.value ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground")}
              >
                {t.label}{lists[t.value].length > 0 && <span className="ml-1.5 tabular-nums opacity-80">{lists[t.value].length}</span>}
              </button>
            ))}
          </div>
        )}
      </header>

      {empty ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <p className="font-heading text-lg font-semibold">Aún no te has inscrito a ningún evento</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Cuando te inscribas a uno, lo verás aquí con su fecha y lugar.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/eventos">
              <CalendarSearch aria-hidden />
              Explorar eventos
            </Link>
          </Button>
        </div>
      ) : (
        <div className="max-w-[900px] space-y-3.5">
          {tab === "upcoming" && payments.map((p) => <PaymentCard key={p.payment.id} p={p} now={now} onUpload={setPayTarget} />)}
          {visible.length === 0 && !(tab === "upcoming" && payments.length > 0) ? (
            <p className="text-sm text-muted-foreground">{EMPTY[tab]}</p>
          ) : (
            visible.map((r) => <RegistrationRow key={keyOf(r)} r={r} now={now} onCancel={setTarget} onQr={setQrTarget} />)
          )}
          <aside className="flex gap-3 rounded-2xl border border-primary/25 bg-primary-light/60 p-4 text-sm">
            <QrCode aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <b>El código QR aparece solo en eventos que lo usan.</b>
              <p className="mt-0.5 text-muted-foreground">Si el organizador no usa código de asistencia, tu inscripción queda confirmada sin QR. Los pagos se confirman cuando el organizador aprueba tu comprobante.</p>
            </div>
          </aside>
        </div>
      )}

      <CheckInQrDialog target={qrTarget} onClose={() => setQrTarget(null)} />

      {payTarget && (
        <PayDialog
          open
          eventId={payTarget.payment.eventId}
          sessionId={payTarget.sessionId}
          tiers={[{ name: payTarget.payment.tier ?? "", amount: payTarget.payment.amount }]}
          onClose={() => { setPayTarget(null); loadPayments(); router.refresh(); }}
        />
      )}

      <Dialog open={target !== null} onOpenChange={(open) => !open && !pending && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Cancelar tu inscripción?</DialogTitle>
            <DialogDescription>
              Dejarás de estar inscrito en {target?.title}. Puedes volver a inscribirte mientras el evento no haya terminado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={pending}>
              Mantener inscripción
            </Button>
            <Button variant="destructive" onClick={confirmCancel} disabled={pending}>
              {pending ? "Cancelando…" : "Cancelar inscripción"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PaymentCard({ p, now, onUpload }: { p: PendingPayment; now: number; onUpload: (p: PendingPayment) => void }) {
  const review = p.payment.status === "in_review";
  return (
    <article className="flex gap-4 rounded-2xl border border-border bg-card p-4">
      <Thumb image={p.image} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-heading font-semibold">{p.title}</h3>
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-gold/25 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
            <Clock className="size-3" aria-hidden />
            {review ? "Comprobante en revisión" : "Falta tu comprobante"}
          </span>
        </div>
        {p.startDate && <p className="text-sm text-muted-foreground"><time dateTime={p.startDate}>{formatTimeRange(p.startDate, p.startDate)}</time>{p.venue ? ` · ${p.venue}` : ""}</p>}
        <div className="mt-2.5 rounded-xl bg-brand-gold/10 px-3 py-2.5 text-sm">
          <b>Código {p.payment.code}</b> · {cop(p.payment.amount)}
          {review ? " · el organizador está revisando tu pago" : ` · tu cupo se aparta ${hoursLeft(p.payment.expiresAt - now)}`}
          {!review && <div className="mt-2"><Button size="sm" onClick={() => onUpload(p)}><Upload aria-hidden />Subir comprobante</Button></div>}
        </div>
      </div>
    </article>
  );
}

function Thumb({ image, muted = false }: { image?: string; muted?: boolean }) {
  return (
    <div className="relative size-16 shrink-0 self-start overflow-hidden rounded-xl" style={image ? undefined : { background: "var(--grad-primary)" }}>
      {image && <Image src={image} alt="" fill sizes="64px" className={cn("object-cover", muted && "opacity-60")} />}
    </div>
  );
}

function RegistrationRow({
  r, now, onCancel, onQr,
}: {
  r: UserRegistrationItem;
  now: number;
  onCancel: (r: UserRegistrationItem) => void;
  onQr: (r: UserRegistrationItem) => void;
}) {
  const muted = r.status === "canceled" || new Date(r.endDate).getTime() < now;
  const d = dateParts(r.startDate);
  const place = [r.venue, r.city].filter(Boolean).join(", ");
  const label = statusLabel(r);
  const confirmed = label === "Asistencia confirmada";
  const waitlist = r.status === "waitlist" && !muted;

  return (
    <article className={cn("flex gap-4 rounded-2xl border bg-card p-4", muted ? "border-border/60" : "border-border")}>
      <div className="relative">
        <Thumb image={r.image} muted={muted} />
        {!muted && (
          <span aria-hidden className="absolute -bottom-1.5 -right-1.5 flex flex-col items-center rounded-lg bg-primary px-1.5 py-0.5 text-white shadow-sm">
            <span className="text-[10px] leading-none capitalize">{d.monthShort}</span>
            <span className="font-heading text-sm leading-tight font-bold tabular-nums">{d.day}</span>
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-heading leading-snug font-semibold">
            <Link href={hrefOf(r)} className={cn("hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", muted && "text-muted-foreground")}>
              {r.title}
            </Link>
          </h3>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-semibold",
              r.status === "canceled" && "bg-muted text-muted-foreground",
              confirmed && "bg-emerald-50 text-emerald-700",
              waitlist && "bg-brand-gold/25 text-amber-800",
              !confirmed && !waitlist && r.status !== "canceled" && "bg-primary-light text-primary-dark",
            )}
          >
            {label}
          </span>
        </div>
        {r.eventTitle && <p className="truncate text-xs text-muted-foreground">{r.eventTitle}</p>}
        <p className="text-sm text-foreground/80"><time dateTime={r.startDate}>{formatTimeRange(r.startDate, r.endDate)}</time></p>
        {place && (
          <p className="flex items-center gap-1 truncate text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{place}</span>
          </p>
        )}
        {waitlist && (
          <p className="pt-1 text-sm text-muted-foreground">Estás en la lista de espera. Si se libera un cupo, te avisamos por correo y tendrás un plazo para confirmarlo.</p>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1.5">
          {canShowCheckInQr(r, now) && !r.checkedIn && (
            <Button size="sm" className="pointer-coarse:h-11" onClick={() => onQr(r)}>
              <QrCode aria-hidden />
              Ver mi entrada
            </Button>
          )}
          {!muted && (
            <Button asChild size="sm" variant="outline" className="pointer-coarse:h-11">
              <Link href={hrefOf(r)}><ExternalLink aria-hidden />Ver evento</Link>
            </Button>
          )}
          {canCancel(r, now) && (
            <Button variant="ghost" size="sm" className="text-primary pointer-coarse:h-11" onClick={() => onCancel(r)}>
              Cancelar inscripción
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
