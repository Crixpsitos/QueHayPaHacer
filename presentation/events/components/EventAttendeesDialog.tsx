"use client";

import { useState, type ReactNode } from "react";
import { Award, Check, Loader2, Lock, MessageCircle, ScanLine, Search, UserPlus, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/app/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/app/components/ui/dialog";
import {
  getEventAttendeesAction,
  type EventAttendeeVM,
} from "@/app/actions/events/get-event-attendees.action";
import { confirmAttendanceAction } from "@/app/actions/studio/confirm-attendance.action";
import { checkInByCodeAction } from "@/app/actions/studio/check-in-by-code.action";
import { addGuestAction, type AddGuestResult } from "@/app/actions/events/add-guest.action";
import { isGuestId } from "@/domain/entities/EventRegistration/guest";
import { AttendanceScannerDialog } from "@/presentation/studio/components/events/registrations/AttendanceScannerDialog";
import { EventIncomeCard, notifyIncomeChanged } from "./EventIncomeCard";
import type { PayTier } from "@/domain/entities/EventRegistration/payment";
import { CopyButton } from "@/presentation/shared/components/CopyButton";

interface EventAttendeesDialogProps {
  /** El escáner con cámara (QR) es de Premium; confirmar escribiendo el código o con el botón es para todas las cuentas. */
  canScanQr?: boolean;
  eventId: string;
  eventTitle: string;
  /** Botón disparador (estilado por el llamador). Se usa con `asChild`. */
  trigger: ReactNode;
}

const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

const cop = (n: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
const cheapest = (t: PayTier[]) => [...t].sort((a, b) => a.amount - b.amount)[0]?.name;

const initials = (name: string) => name.slice(0, 2).toUpperCase();

/**
 * Modal de "Inscritos" para el organizador de un evento (pensado para cuentas
 * NO Premium, que no tienen acceso al Estudio). Muestra la lista de
 * personas inscritas con buen detalle visual y "cargar más" por cursor.
 */
export function EventAttendeesDialog({ eventId, eventTitle, trigger, canScanQr = false }: EventAttendeesDialogProps) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [attendees, setAttendees] = useState<EventAttendeeVM[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [requiresAttendance, setRequiresAttendance] = useState(false);
  const [total, setTotal] = useState(0);
  const [isExternal, setIsExternal] = useState(false);
  const [capacity, setCapacity] = useState<number | undefined>();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestRes, setGuestRes] = useState<AddGuestResult | null>(null);
  const [query, setQuery] = useState("");
  const [tiers, setTiers] = useState<PayTier[]>([]);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [guestTier, setGuestTier] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeMsg, setCodeMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchFirstPage = async () => {
    setLoading(true);
    setError(null);
    const res = await getEventAttendeesAction(eventId);
    if (res.success) {
      setAttendees(res.attendees);
      setNextCursor(res.nextCursor);
      setRequiresAttendance(res.requiresAttendance);
      setTotal(res.total);
      setIsExternal(res.isExternal);
      setCapacity(res.capacity);
      setTiers(res.tiers);
      setGuestTier((g) => g || cheapest(res.tiers) || "");
    } else {
      setError(res.error);
    }
    setLoading(false);
    setLoaded(true);
  };

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    const res = await getEventAttendeesAction(eventId, nextCursor);
    if (res.success) {
      setAttendees((prev) => [...prev, ...res.attendees]);
      setNextCursor(res.nextCursor);
    } else {
      setError(res.error);
    }
    setLoadingMore(false);
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && !loaded) void fetchFirstPage();
  };

  const addGuest = async () => {
    setGuestBusy(true);
    const r = await addGuestAction(eventId, { name: guestName, phone: guestPhone, email: guestEmail, tier: tiers.length ? guestTier : undefined });
    setGuestBusy(false);
    setGuestRes(r);
    if (r.success) { setGuestName(""); setGuestPhone(""); setGuestEmail(""); void fetchFirstPage(); }
  };
  const confirmByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || codeBusy) return;
    setCodeBusy(true);
    setCodeMsg(null);
    const r = await checkInByCodeAction({ eventId, input: code }).catch(() => null);
    setCodeBusy(false);
    if (!r || !r.success) return setCodeMsg({ ok: false, text: r?.error ?? "No se pudo confirmar." });
    setCodeMsg({ ok: true, text: r.alreadyConfirmed ? `${r.name} ya estaba confirmado` : `Asistencia confirmada: ${r.name}` });
    setCode("");
    notifyIncomeChanged(r.paid);
    void fetchFirstPage();
  };
  const confirmed = attendees.filter((a) => a.attendanceConfirmed).length;
  const confirm = async (userId: string) => {
    setConfirming(userId);
    const a = attendees.find((x) => x.userId === userId);
    const tier = tiers.length ? (picked[userId] ?? a?.tier ?? cheapest(tiers)) : undefined;
    const r = await confirmAttendanceAction(eventId, userId, undefined, tier);
    setConfirming(null);
    if (r.success) {
      const amount = tiers.find((t) => t.name === tier)?.amount;
      setAttendees((prev) => prev.map((x) => (x.userId === userId ? { ...x, attendanceConfirmed: true, ...(tier && amount ? { tier, paidAmount: amount } : {}) } : x)));
      notifyIncomeChanged(r.paid);
    }
    else setError(r.error ?? "No se pudo confirmar.");
  };
  const filtered = query.trim()
    ? attendees.filter((a) => a.name.toLowerCase().includes(query.trim().toLowerCase()))
    : attendees;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-gray-100 px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Users className="h-4 w-4" />
            </span>
            {isExternal ? "Interesados" : "Inscritos"}
            {!loading && (
              <span className="ml-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
                {total}
              </span>
            )}
          </DialogTitle>
          <DialogDescription className="truncate">
            {isExternal ? `Personas que pulsaron «inscribirme» en «${eventTitle}». Confirma a quien fue o pagó.` : `Personas inscritas a «${eventTitle}».`}
          </DialogDescription>
        </DialogHeader>

        {isExternal && !loading && !error ? (
          <div className="grid gap-1.5 border-b border-gray-100 px-5 py-3">
            <div className="flex items-baseline justify-between text-sm">
              <span><strong>{total}</strong> interesados · <strong>{confirmed}</strong> confirmados</span>
              {capacity ? <span className="text-xs text-gray-500">Cupo {capacity}</span> : null}
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-gray-100" role="img" aria-label={`${total} interesados y ${confirmed} confirmados${capacity ? ` de ${capacity} cupos` : ""}`}>
              <div className="relative h-full" style={{ width: `${Math.min(100, ((capacity ?? Math.max(total, 1)) > 0 ? (total / (capacity ?? Math.max(total, 1))) * 100 : 0))}%` }}>
                <div className="absolute inset-0 rounded-full bg-[#FFB703]" />
                <div className="absolute inset-y-0 left-0 rounded-full bg-[#9B0A26]" style={{ width: `${total ? Math.min(100, (confirmed / total) * 100) : 0}%` }} />
              </div>
            </div>
            <p className="text-xs text-gray-500">Dorado: interesados. Vinotinto: confirmados{attendees.length < total ? " (de los que ya cargaste)" : ""}.</p>
          </div>
        ) : null}

        {!loading && !error && (isExternal || requiresAttendance) ? (
          <div className="grid gap-3 border-b border-gray-100 px-5 py-3">
            {isExternal && tiers.length ? <EventIncomeCard eventId={eventId} /> : null}
            {requiresAttendance ? (
              <form onSubmit={(e) => void confirmByCode(e)} className="grid gap-1.5">
                <label htmlFor="attendees-code" className="text-sm font-semibold text-gray-900">Confirmar con el código del asistente</label>
                <div className="flex gap-2">
                  <input id="attendees-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="h-11 min-w-0 flex-1 rounded-xl border border-gray-200 px-3 font-mono text-sm uppercase tracking-wider outline-none focus-visible:ring-2 focus-visible:ring-[#9B0A26]" />
                  <button type="submit" disabled={codeBusy || !code.trim()} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#9B0A26] px-4 text-sm font-semibold text-white disabled:opacity-50">{codeBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}Confirmar</button>
                </div>
                {codeMsg ? <p role="status" className={`text-xs font-medium ${codeMsg.ok ? "text-emerald-700" : "text-red-600"}`}>{codeMsg.text}</p> : <p className="text-xs text-gray-500">El código está en la entrada de cada asistente. Escanearlo con la cámara es de Premium.</p>}
              </form>
            ) : null}
            {requiresAttendance ? (
              canScanQr ? (
                <button type="button" onClick={() => setScanOpen(true)} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#9B0A26] px-4 text-sm font-semibold text-[#9B0A26] hover:bg-[#FDF2F4]">
                  <ScanLine className="h-4 w-4" aria-hidden /> Escanear QR con la cámara
                </button>
              ) : (
                <a href="/premium" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-gray-200 px-4 text-sm font-semibold text-gray-600 hover:bg-gray-50">
                  <Lock className="h-4 w-4" aria-hidden /> Escanear con QR · Premium
                </a>
              )
            ) : null}
          </div>
        ) : null}

        <div className="border-b border-gray-100 px-5 py-3">
          {!adding ? (
            <button type="button" onClick={() => { setAdding(true); setGuestRes(null); }} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#9B0A26] px-4 text-sm font-semibold text-[#9B0A26] hover:bg-[#FDF2F4]">
              <UserPlus className="h-4 w-4" aria-hidden /> Agregar persona sin cuenta
            </button>
          ) : (
            <div className="grid gap-2">
              <p className="text-xs text-gray-500">Para quien se inscribió por WhatsApp o llega a la puerta. Le generamos su entrada con QR. El WhatsApp es un dato personal: úsalo solo para enviarle su entrada.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-medium text-gray-700">Nombre<input value={guestName} onChange={(e) => setGuestName(e.target.value)} maxLength={80} placeholder="Ana María Ruiz" className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm font-normal outline-none focus:border-[#9B0A26]" /></label>
                {tiers.length > 1 ? (
                  <label className="grid gap-1 text-xs font-medium text-gray-700 sm:col-span-2">Categoría de la entrada<select value={guestTier} onChange={(e) => setGuestTier(e.target.value)} className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm font-normal">{tiers.map((t) => <option key={t.name} value={t.name}>{t.name} · {cop(t.amount)}</option>)}</select></label>
                ) : null}
                <label className="grid gap-1 text-xs font-medium text-gray-700">WhatsApp (opcional)<input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} inputMode="tel" placeholder="300 123 4567" className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm font-normal outline-none focus:border-[#9B0A26]" /></label>
                <label className="grid gap-1 text-xs font-medium text-gray-700">Correo *<input value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} type="email" inputMode="email" placeholder="ana@correo.com" className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm font-normal outline-none focus:border-[#9B0A26]" /></label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={guestBusy || guestName.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guestEmail.trim())} onClick={() => void addGuest()} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#9B0A26] px-4 text-sm font-semibold text-white disabled:opacity-50">{guestBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Crear entrada</button>
                <button type="button" onClick={() => { setAdding(false); setGuestRes(null); }} className="min-h-10 rounded-full px-3 text-sm font-semibold text-gray-500">Cerrar</button>
              </div>
              {guestRes && !guestRes.success ? <p role="alert" className="text-xs font-medium text-red-600">{guestRes.error}</p> : null}
              {guestRes?.success ? (
                <div role="status" className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-sm font-semibold text-emerald-900">Listo: {guestRes.name} quedó inscrita.</p>
                  <div className="flex flex-wrap gap-2">
                    <a href={guestRes.whatsappHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#14532D] px-4 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4" aria-hidden /> Enviar entrada por WhatsApp</a>
                    <CopyButton text={guestRes.url} label="Copiar enlace" />
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Búsqueda (filtra lo ya cargado en cliente). */}
        <div className="border-b border-gray-100 px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre…"
              className="h-9 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-3 text-sm outline-none transition-colors focus:border-indigo-400"
            />
          </div>
        </div>

        <div className="min-h-[200px] flex-1 overflow-y-auto px-2 py-2">
          {loading ? (
            <div className="flex flex-col gap-2 px-3 py-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 py-2">
                  <div className="h-9 w-9 animate-pulse rounded-full bg-gray-100" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-1/3 animate-pulse rounded bg-gray-100" />
                    <div className="h-2.5 w-1/4 animate-pulse rounded bg-gray-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <p className="text-sm text-red-600">{error}</p>
              <button
                type="button"
                onClick={() => void fetchFirstPage()}
                className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
              >
                Reintentar
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-50 text-gray-300">
                <Users className="h-6 w-6" />
              </span>
              <p className="text-sm font-medium text-gray-700">
                {query ? "Sin resultados" : "Aún no hay inscritos"}
              </p>
              <p className="max-w-xs text-xs text-gray-400">
                {query
                  ? "Prueba con otro nombre."
                  : "Cuando alguien se inscriba a tu evento, aparecerá aquí."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {filtered.map((a) => (
                <li key={a.userId} className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-gray-50">
                  <Avatar className="h-9 w-9 border border-gray-200">
                    <AvatarImage src={a.photoURL} alt={a.name} />
                    <AvatarFallback className="bg-indigo-50 text-xs font-semibold text-indigo-700">
                      {initials(a.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate text-sm font-medium text-gray-900">
                      <span className="truncate">{a.name}</span>
                      {a.isCreator && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                          <Award className="h-3.5 w-3.5" aria-hidden />
                          Creador
                        </span>
                      )}
                      {a.handle && (
                        <span className="shrink-0 text-xs font-normal text-gray-400">@{a.handle}</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-gray-400" suppressHydrationWarning>
                      {isGuestId(a.userId) ? "Agregado por ti" : isExternal ? "Se interesó el" : "Inscrito el"} {formatDateTime(a.registeredAt)}
                    </p>
                  </div>
                  {requiresAttendance &&
                    (a.attendanceConfirmed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <Check className="h-3 w-3" />
                        Asistió{a.paidAmount ? ` · ${a.tier ? `${a.tier} ` : ""}${cop(a.paidAmount)}` : ""}
                      </span>
                    ) : isExternal ? (
                      <span className="flex items-center gap-1.5">
                      {tiers.length > 1 ? (
                        <select aria-label={`Categoría que pagó ${a.name}`} value={picked[a.userId] ?? a.tier ?? cheapest(tiers)} onChange={(e) => setPicked((p) => ({ ...p, [a.userId]: e.target.value }))} className="min-h-9 max-w-[8.5rem] rounded-lg border border-gray-200 bg-white px-1.5 text-xs">
                          {tiers.map((t) => <option key={t.name} value={t.name}>{t.name} · {cop(t.amount)}</option>)}
                        </select>
                      ) : null}
                      <button type="button" disabled={confirming === a.userId} onClick={() => void confirm(a.userId)} className="inline-flex min-h-9 items-center rounded-full bg-[#9B0A26] px-3 text-xs font-semibold text-white disabled:opacity-60">
                        {confirming === a.userId ? "Confirmando…" : tiers.length ? "Pagó" : "Confirmar"}
                      </button>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-500">Pendiente</span>
                        <button type="button" disabled={confirming === a.userId} onClick={() => void confirm(a.userId)} className="inline-flex min-h-9 items-center rounded-full bg-[#9B0A26] px-3 text-xs font-semibold text-white disabled:opacity-60">{confirming === a.userId ? "Confirmando…" : "Confirmar"}</button>
                      </span>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Pie: cargar más (solo si no estamos filtrando en cliente). */}
        {!loading && !error && nextCursor && !query && (
          <div className="border-t border-gray-100 px-5 py-3">
            <button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
              Cargar más
            </button>
          </div>
        )}
      </DialogContent>
      {canScanQr && requiresAttendance ? <AttendanceScannerDialog eventId={eventId} open={scanOpen} onOpenChange={(o) => { setScanOpen(o); if (!o) void fetchFirstPage(); }} /> : null}
    </Dialog>
  );
}
